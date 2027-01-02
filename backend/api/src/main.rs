use std::{env, net::Ipv4Addr, process::ExitCode};

use axum::{
    Json, Router,
    http::{StatusCode, header},
    response::{IntoResponse, Response},
    routing::get,
};
use serde_json::json;
use tokio::net::TcpListener;
use uuid::Uuid;

fn reply(status: StatusCode, code: &str, message: &str) -> Response {
    let id = Uuid::new_v4().to_string();
    let body = json!({"code": code, "message": message, "request_id": id});
    eprintln!(
        "{}",
        json!({"event":"response","status":status.as_u16(),"request_id":id})
    );
    (
        status,
        [
            (header::CACHE_CONTROL, "no-store"),
            (header::X_CONTENT_TYPE_OPTIONS, "nosniff"),
        ],
        Json(body),
    )
        .into_response()
}

async fn health() -> Response {
    reply(StatusCode::OK, "OK", "API is running")
}

async fn missing() -> Response {
    reply(StatusCode::NOT_FOUND, "NOT_FOUND", "Not found")
}

async fn unsupported() -> Response {
    reply(
        StatusCode::METHOD_NOT_ALLOWED,
        "METHOD_NOT_ALLOWED",
        "Method not allowed",
    )
}

fn app() -> Router {
    Router::new()
        .route("/api/v1/health", get(health).fallback(unsupported))
        .fallback(missing)
}

fn port(value: Result<String, env::VarError>) -> Result<u16, &'static str> {
    match value {
        Err(env::VarError::NotPresent) => Ok(8080),
        Ok(s) if s.bytes().all(|b| b.is_ascii_digit()) => s.parse().map_err(|_| "invalid_port"),
        _ => Err("invalid_port"),
    }
}

async fn serve() -> Result<(), &'static str> {
    let port = port(env::var("FAB_API_PORT"))?;
    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, port))
        .await
        .map_err(|_| "bind_failed")?;
    let port = listener.local_addr().map_err(|_| "address_failed")?.port();
    let mut terminate = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        .map_err(|_| "signal_failed")?;
    println!("{}", json!({"event":"listening","port":port}));
    axum::serve(listener, app())
        .with_graceful_shutdown(async move {
            tokio::select! {
                _ = tokio::signal::ctrl_c() => (),
                _ = terminate.recv() => (),
            }
        })
        .await
        .map_err(|_| "serve_failed")
}

#[tokio::main(flavor = "current_thread")]
async fn main() -> ExitCode {
    match serve().await {
        Ok(()) => ExitCode::SUCCESS,
        Err(code) => {
            eprintln!("{}", json!({"event":"startup_error","code":code}));
            ExitCode::FAILURE
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_and_explicit_port() {
        assert_eq!(port(Err(env::VarError::NotPresent)), Ok(8080));
        assert_eq!(port(Ok("0".into())), Ok(0));
        assert_eq!(port(Ok("8888".into())), Ok(8888));
    }

    #[test]
    fn malformed_port_is_rejected() {
        for value in ["", "65536", "-1", "+80", " 80", "0.0.0.0:80"] {
            assert_eq!(port(Ok(value.into())), Err("invalid_port"));
        }
    }
}
