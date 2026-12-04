use std::fs;
use std::path::Path;

use log::{info, warn, error};
#[cfg(unix)]
use log::debug;
use sha2::{Digest, Sha256};

use super::get_target_triple;

pub fn sha256_hex(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}

fn sha256_file(path: &Path) -> std::io::Result<String> {
    let mut hasher = Sha256::new();
    std::io::copy(&mut fs::File::open(path)?, &mut hasher)?;
    Ok(format!("{:x}", hasher.finalize()))
}

fn is_sha256_hex(s: &str) -> bool {
    s.len() == 64 && s.chars().all(|c| c.is_ascii_hexdigit())
}

/// Looks up the SHA-256 of `filename` in a `sha256sum`-style listing (`<hash>  <name>`,
/// optionally `<hash> *<name>`). If the text is a single bare hash (a `.sha256`
/// sidecar), that hash is returned. The result is lowercase.
pub fn find_checksum(text: &str, filename: &str) -> Option<String> {
    let lines: Vec<&str> = text.lines().map(str::trim).filter(|l| !l.is_empty()).collect();
    if let [only] = lines.as_slice() {
        if is_sha256_hex(only) {
            return Some(only.to_ascii_lowercase());
        }
    }
    lines.iter().find_map(|line| {
        let mut parts = line.split_whitespace();
        let hash = parts.next()?;
        let name = parts.next()?.trim_start_matches('*');
        (is_sha256_hex(hash) && name == filename && parts.next().is_none())
            .then(|| hash.to_ascii_lowercase())
    })
}

/// Blocking HTTP client for downloads: bounded connect and total time so a stalled server cannot hang an update.
pub fn download_client() -> reqwest::Result<reqwest::blocking::Client> {
    reqwest::blocking::Client::builder()
        .connect_timeout(std::time::Duration::from_secs(15))
        .timeout(std::time::Duration::from_secs(600))
        .build()
}

pub fn digest_from_release(json: &str, filename: &str) -> Option<String> {
    let release: serde_json::Value = serde_json::from_str(json).ok()?;
    release.get("assets")?.as_array()?.iter().find_map(|asset| {
        if asset.get("name")?.as_str()? != filename {
            return None;
        }
        let hash = asset.get("digest")?.as_str()?.strip_prefix("sha256:")?;
        is_sha256_hex(hash).then(|| hash.to_ascii_lowercase())
    })
}

/// SHA-256 GitHub computes for an asset of `owner/repo`; `release` is `latest` or `tags/<tag>`.
pub fn fetch_github_digest(repo_path: &str, release: &str, filename: &str) -> Option<String> {
    let url = format!("https://api.github.com/repos/{}/releases/{}", repo_path, release);
    let response = download_client().ok()?
        .get(url)
        .header(reqwest::header::USER_AGENT, "dischord-code-studio")
        .header(reqwest::header::ACCEPT, "application/vnd.github+json")
        .send().ok()?;
    if !response.status().is_success() {
        return None;
    }
    digest_from_release(&response.text().ok()?, filename)
}

const SERVER_URL: &str = "https://api.theindiebrand.es";

#[derive(Debug, PartialEq)]
pub struct ServerChecksum {
    pub tag: String,
    pub sha256: String,
}

pub fn parse_server_checksum(json: &str, filename: &str) -> Option<ServerChecksum> {
    let body: serde_json::Value = serde_json::from_str(json).ok()?;
    if body.get("file")?.as_str()? != filename {
        return None;
    }
    let tag = body.get("tag")?.as_str()?;
    let sha256 = body.get("sha256")?.as_str()?;
    let tag_ok = !tag.is_empty() && tag.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'));
    (tag_ok && is_sha256_hex(sha256)).then(|| ServerChecksum { tag: tag.to_string(), sha256: sha256.to_ascii_lowercase() })
}

fn fetch_server_checksum(component: &str, filename: &str) -> Option<ServerChecksum> {
    let url = format!("{}/download/{}/latest/{}/checksum", SERVER_URL, component, std::env::consts::OS);
    // A small JSON answer: keep the short per-request limit instead of the client's download one.
    let response = download_client().ok()?.get(url).timeout(std::time::Duration::from_secs(10)).send().ok()?;
    if !response.status().is_success() {
        return None;
    }
    parse_server_checksum(&response.text().ok()?, filename)
}

fn fetch_text(url: &str) -> Option<String> {
    let response = download_client().ok()?.get(url).send().ok()?;
    if !response.status().is_success() {
        return None;
    }
    response.text().ok()
}

pub fn download_tool(name: &str, dest: &Path) -> Result<(), Box<dyn std::error::Error>> {
    let repo = if name == "chord" { "DischordCLI" } else { "DisChord" };
    let target = get_target_triple()?;
    let ext = if cfg!(windows) { ".exe" } else { "" };

    let filename = format!("{}-{}{}", name, target, ext);
    let component = if name == "chord" { "cli" } else { "compiler" };

    let from_server = fetch_server_checksum(component, &filename);
    let release_path = match &from_server {
        Some(c) => format!("download/{}", c.tag),
        None => "latest/download".to_string(),
    };
    let url = format!("https://github.com/DisChord-Org/{}/releases/{}/{}", repo, release_path, filename);

    info!("Descargando herramienta: {} desde {}", name, url);

    let mut response = download_client()?.get(&url).send()?;
    if !response.status().is_success() {
        let err_msg = format!("Error de descarga (HTTP {}): {}", response.status(), name);
        error!("{}", err_msg);
        return Err(err_msg.into());
    }

    let tmp_dest = dest.with_extension("download");
    let mut file = fs::File::create(&tmp_dest)?;
    let copy_result = response.copy_to(&mut file);
    drop(file);

    if let Err(e) = copy_result {
        let _ = fs::remove_file(&tmp_dest);
        return Err(e.into());
    }

    let base = url.rsplit_once('/').map(|(b, _)| b).unwrap_or(&url).to_string();
    let github_release = from_server.as_ref().map(|c| format!("tags/{}", c.tag)).unwrap_or_else(|| "latest".to_string());
    let expected = from_server.as_ref().map(|c| c.sha256.clone())
        .or_else(|| {
            [format!("{}.sha256", url), format!("{}/SHA256SUMS", base), format!("{}/checksums.txt", base)]
                .iter()
                .find_map(|u| fetch_text(u).and_then(|t| find_checksum(&t, &filename)))
        })
        .or_else(|| fetch_github_digest(&format!("DisChord-Org/{}", repo), &github_release, &filename));
    match expected {
        Some(expected) => {
            let actual = sha256_file(&tmp_dest).inspect_err(|_| {
                let _ = fs::remove_file(&tmp_dest);
            })?;
            if actual != expected {
                let _ = fs::remove_file(&tmp_dest);
                let msg = format!("La suma SHA-256 de {} no coincide con la publicada; se descartó la descarga.", name);
                error!("{} (esperada {}, obtenida {})", msg, expected, actual);
                return Err(msg.into());
            }
            info!("SHA-256 de {} verificado", name);
        }
        None => warn!("No hay checksum publicado para {}: se instala sin verificar integridad", name),
    }

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let mut perms = fs::metadata(&tmp_dest)?.permissions();
        perms.set_mode(0o755);
        fs::set_permissions(&tmp_dest, perms)?;
        debug!("Permisos 755 aplicados a {:?}", tmp_dest);
    }

    fs::rename(&tmp_dest, dest)?;

    info!("Herramienta {} descargada correctamente en {:?}", name, dest);
    Ok(())
}
