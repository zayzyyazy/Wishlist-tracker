use std::sync::{Arc, Mutex};

#[cfg(not(debug_assertions))]
use base64::{engine::general_purpose::STANDARD, Engine};
#[cfg(not(debug_assertions))]
use log::{error, info, warn};
use tauri::Manager;
#[cfg(not(debug_assertions))]
use tauri::RunEvent;
#[cfg(not(debug_assertions))]
use url::Url;

#[cfg(not(debug_assertions))]
use std::fs::OpenOptions;
#[cfg(not(debug_assertions))]
use std::io::{Read, Write};
#[cfg(not(debug_assertions))]
use std::net::{SocketAddr, TcpStream};
#[cfg(not(debug_assertions))]
use std::path::PathBuf;
#[cfg(not(debug_assertions))]
use std::process::{Command, Stdio};
#[cfg(not(debug_assertions))]
use std::time::{Duration, Instant};

#[derive(Clone)]
pub struct ServerChild(pub Arc<Mutex<Option<std::process::Child>>>);

#[cfg(not(debug_assertions))]
fn bundled_node_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
  let res = app
    .path()
    .resource_dir()
    .map_err(|e| format!("resource_dir: {e}"))?;
  let p = res.join("bundled-node").join("bin").join("node");
  if p.exists() {
    return Ok(p);
  }
  Err(format!(
    "Bundled Node not found at {}. Re-run npm run build:desktop.",
    p.display()
  ))
}

#[cfg(not(debug_assertions))]
fn server_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
  let res = app
    .path()
    .resource_dir()
    .map_err(|e| format!("resource_dir: {e}"))?;
  let dir = res.join("desktop-server");
  if dir.join("server.js").exists() {
    return Ok(dir);
  }
  Err(format!(
    "Bundled server missing at {}. Re-run npm run tauri:build.",
    dir.display()
  ))
}

#[cfg(not(debug_assertions))]
fn wait_for_http(port: u16) -> Result<(), String> {
  let addr = SocketAddr::from(([127, 0, 0, 1], port));
  let deadline = Instant::now() + Duration::from_secs(90);
  info!("Waiting for Next.js on {addr} …");

  while Instant::now() < deadline {
    if let Ok(mut stream) = TcpStream::connect_timeout(&addr, Duration::from_millis(400)) {
      let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
      let _ = stream.write_all(b"GET / HTTP/1.0\r\nHost: 127.0.0.1\r\n\r\n");
      let mut buf = [0u8; 24];
      if let Ok(n) = stream.read(&mut buf) {
        let head = String::from_utf8_lossy(&buf[..n]);
        if head.contains("200")
          || head.contains("302")
          || head.contains("301")
          || head.contains("404")
          || head.contains("500")
        {
          info!("Next.js responded on port {port}.");
          return Ok(());
        }
      }
    }
    std::thread::sleep(Duration::from_millis(200));
  }

  Err(format!(
    "Timed out waiting for server on port {port}. See server.log in the app data folder."
  ))
}

#[cfg(not(debug_assertions))]
fn show_fatal(win: &tauri::WebviewWindow, title: &str, detail: &str) {
  error!("{title}: {detail}");
  let body = html_escape(detail);
  let html = format!(
    "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>{title}</title>\
     <style>body{{font-family:system-ui;margin:2rem;max-width:40rem;line-height:1.5}}\
     code{{background:#eee;padding:0.2em 0.4em}}</style></head><body>\
     <h1>{title}</h1><p>{body}</p>\
     <p>Details are also written to <code>server.log</code> in your app data folder.</p></body></html>"
  );
  let data_url = format!("data:text/html;base64,{}", STANDARD.encode(html.as_bytes()));
  if let Ok(u) = Url::parse(&data_url) {
    let _ = win.navigate(u);
  }
  let _ = win.show();
  rfd::MessageDialog::new()
    .set_title(title)
    .set_description(detail)
    .set_level(rfd::MessageLevel::Error)
    .show();
}

#[cfg(not(debug_assertions))]
fn html_escape(s: &str) -> String {
  s.replace('&', "&amp;")
    .replace('<', "&lt;")
    .replace('>', "&gt;")
    .replace('"', "&quot;")
}

#[cfg(not(debug_assertions))]
fn start_bundled_server(
  app: &tauri::AppHandle,
  child_slot: &Arc<Mutex<Option<std::process::Child>>>,
) -> Result<u16, String> {
  let node = bundled_node_path(app)?;
  let server_root = server_dir(app)?;
  let data_dir = app
    .path()
    .app_data_dir()
    .map_err(|e| format!("app_data_dir: {e}"))?;
  std::fs::create_dir_all(&data_dir).map_err(|e| format!("create_dir_all: {e}"))?;

  let db_path = data_dir.join("wishlist.db");
  let db_url = format!("file:{}", db_path.display());

  let template_db = server_root
    .join("database-template")
    .join("wishlist.db");
  if !template_db.exists() {
    return Err(format!(
      "Bundled database template missing at {}. Rebuild with npm run build:desktop.",
      template_db.display()
    ));
  }

  if !db_path.exists() {
    info!(
      "No user database at {}; copying bundled template (first launch) …",
      db_path.display()
    );
    std::fs::copy(&template_db, &db_path).map_err(|e| {
      format!(
        "Failed to copy database template to {}: {e}",
        db_path.display()
      )
    })?;
    info!("Initialized local database from bundled template.");
  } else {
    info!("Using existing database at {}.", db_path.display());
  }

  info!("SQLite database URL for server: {db_url}");

  let log_path = data_dir.join("server.log");
  let log_file = OpenOptions::new()
    .create(true)
    .append(true)
    .open(&log_path)
    .map_err(|e| format!("open server.log: {e}"))?;
  info!("Server logs: {}", log_path.display());

  let listener = std::net::TcpListener::bind("127.0.0.1:0").map_err(|e| format!("bind: {e}"))?;
  let port = listener
    .local_addr()
    .map_err(|e| format!("local_addr: {e}"))?
    .port();
  drop(listener);
  info!("Starting Next.js on 127.0.0.1:{port} …");

  let log_clone = log_file
    .try_clone()
    .map_err(|e| format!("log dup: {e}"))?;
  let mut cmd = Command::new(&node);
  cmd.current_dir(&server_root)
    .arg("server.js")
    .env("DATABASE_URL", &db_url)
    .env("PORT", port.to_string())
    .env("HOSTNAME", "127.0.0.1")
    .env("NODE_ENV", "production")
    .stdout(Stdio::from(log_file))
    .stderr(Stdio::from(log_clone));

  let child = cmd.spawn().map_err(|e| format!("spawn server: {e}"))?;
  info!("Next.js process started (pid {}).", child.id());

  *child_slot
    .lock()
    .map_err(|e| format!("lock child mutex: {e}"))? = Some(child);

  wait_for_http(port)?;
  Ok(port)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let server_proc = Arc::new(Mutex::new(None));

  tauri::Builder::default()
    .plugin(
      tauri_plugin_log::Builder::default()
        .level(if cfg!(debug_assertions) {
          log::LevelFilter::Debug
        } else {
          log::LevelFilter::Info
        })
        .build(),
    )
    .manage(ServerChild(server_proc.clone()))
    .setup(move |app| {
      let win = match app.get_webview_window("main") {
        Some(w) => w,
        None => {
          log::error!("main webview window not found");
          return Ok(());
        }
      };

      #[cfg(debug_assertions)]
      {
        let _ = win.show();
        log::info!("Dev build: Next.js comes from beforeDevCommand / devUrl.");
        return Ok(());
      }

      #[cfg(not(debug_assertions))]
      {
        match start_bundled_server(&app.handle(), &server_proc) {
          Ok(port) => {
            let url = format!("http://127.0.0.1:{port}");
            info!("Navigating webview to {url}");
            let parsed = Url::parse(&url).map_err(|e| format!("invalid url: {e}"))?;
            win
              .navigate(parsed)
              .map_err(|e| format!("navigate failed: {e}"))?;
            win.show().map_err(|e| format!("show window: {e}"))?;
          }
          Err(e) => {
            show_fatal(&win, "Wishlist Planner — server failed", &e);
          }
        }
        Ok(())
      }
    })
    .build(tauri::generate_context!())
    .expect("error while building tauri application")
    .run(|app_handle, event| {
      #[cfg(not(debug_assertions))]
      {
        if let RunEvent::Exit = event {
          info!("App exit: stopping Next.js if running …");
          if let Some(state) = app_handle.try_state::<ServerChild>() {
            if let Ok(mut g) = state.0.lock() {
              if let Some(mut c) = g.take() {
                if let Err(err) = c.kill() {
                  warn!("kill server: {err}");
                }
                let _ = c.wait();
              }
            }
          }
        }
      }
      #[cfg(debug_assertions)]
      {
        let _ = (app_handle, event);
      }
    });
}
