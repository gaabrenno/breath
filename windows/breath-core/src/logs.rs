//! Leitura incremental dos logs `root/<projeto>/*.jsonl` do Claude Code.
//! O parse dos registros fica no núcleo JS; aqui só se entregam os bytes novos.

use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

/// Trecho novo (só linhas completas) de um arquivo.
#[derive(Debug, Serialize)]
pub struct Chunk {
    pub path: String,
    /// O arquivo encolheu: descarte o que já tinha e recomece com `text`.
    pub reset: bool,
    pub text: String,
}

#[derive(Debug, Serialize)]
pub struct LogBatch {
    /// Todos os `.jsonl` encontrados.
    pub alive: Vec<String>,
    /// Os com mtime ≥ piso.
    pub active: Vec<String>,
    pub chunks: Vec<Chunk>,
}

pub struct LogReader {
    pub root: PathBuf,
    /// Bytes já entregues por arquivo (sempre logo após um `\n`).
    pub offsets: HashMap<PathBuf, u64>,
}

struct Found {
    path: PathBuf,
    size: u64,
    mtime_ms: f64,
}

fn list_dir(dir: &Path) -> Vec<fs::DirEntry> {
    let mut out: Vec<_> = match fs::read_dir(dir) {
        Ok(rd) => rd.filter_map(Result::ok).collect(),
        Err(_) => return Vec::new(),
    };
    out.sort_by_key(|e| e.file_name());
    out
}

fn scan(root: &Path) -> Vec<Found> {
    let mut out = Vec::new();
    for proj in list_dir(root) {
        if !proj.file_type().map(|t| t.is_dir()).unwrap_or(false) {
            continue;
        }
        for entry in list_dir(&proj.path()) {
            let path = entry.path();
            if path.extension().and_then(|e| e.to_str()) != Some("jsonl") {
                continue;
            }
            let Ok(meta) = entry.metadata() else { continue };
            if !meta.is_file() {
                continue;
            }
            let mtime_ms = meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map_or(0.0, |d| d.as_secs_f64() * 1000.0);
            out.push(Found {
                path,
                size: meta.len(),
                mtime_ms,
            });
        }
    }
    out
}

/// Bytes de `path` a partir de `from` até o fim do arquivo.
fn read_from(path: &Path, from: u64) -> std::io::Result<Vec<u8>> {
    let mut f = File::open(path)?;
    f.seek(SeekFrom::Start(from))?;
    let mut buf = Vec::new();
    f.read_to_end(&mut buf)?;
    Ok(buf)
}

impl LogReader {
    pub fn new(root: &Path) -> Self {
        LogReader {
            root: root.to_path_buf(),
            offsets: HashMap::new(),
        }
    }

    /// Varre os logs; lê só os ativos que cresceram, até o último `\n`.
    pub fn read(&mut self, mtime_floor_ms: f64) -> LogBatch {
        let mut batch = LogBatch {
            alive: Vec::new(),
            active: Vec::new(),
            chunks: Vec::new(),
        };
        let mut alive = HashSet::new();
        for f in scan(&self.root) {
            let name = f.path.to_string_lossy().into_owned();
            batch.alive.push(name.clone());
            alive.insert(f.path.clone());
            if f.mtime_ms < mtime_floor_ms {
                continue;
            }
            batch.active.push(name.clone());
            let known = self.offsets.get(&f.path).copied();
            let reset = known.is_some_and(|off| f.size < off);
            let offset = if reset { 0 } else { known.unwrap_or(0) };
            if !reset && f.size <= offset {
                continue;
            }
            let Ok(bytes) = read_from(&f.path, offset) else {
                continue;
            };
            let end = bytes.iter().rposition(|&b| b == b'\n').map_or(0, |i| i + 1);
            if end == 0 && !reset {
                continue;
            }
            self.offsets.insert(f.path, offset + end as u64);
            batch.chunks.push(Chunk {
                path: name,
                reset,
                text: String::from_utf8_lossy(&bytes[..end]).into_owned(),
            });
        }
        self.offsets.retain(|p, _| alive.contains(p));
        batch
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs::{self, OpenOptions};
    use std::io::Write;
    use std::path::Path;
    use std::time::{Duration, SystemTime};

    fn setup() -> (tempfile::TempDir, PathBuf) {
        let tmp = tempfile::tempdir().unwrap();
        let proj = tmp.path().join("proj");
        fs::create_dir(&proj).unwrap();
        let file = proj.join("a.jsonl");
        (tmp, file)
    }

    fn append(path: &Path, bytes: &[u8]) {
        let mut f = OpenOptions::new()
            .create(true)
            .append(true)
            .open(path)
            .unwrap();
        f.write_all(bytes).unwrap();
    }

    fn key(p: &Path) -> String {
        p.to_string_lossy().into_owned()
    }

    #[test]
    fn incremental_complete_lines() {
        let (tmp, file) = setup();
        let mut r = LogReader::new(tmp.path());
        append(&file, b"{\"a\":1}\n{\"b\":2}\n");
        let b = r.read(0.0);
        assert_eq!(b.alive, vec![key(&file)]);
        assert_eq!(b.active, vec![key(&file)]);
        assert_eq!(b.chunks.len(), 1);
        assert_eq!(b.chunks[0].path, key(&file));
        assert!(!b.chunks[0].reset);
        assert_eq!(b.chunks[0].text, "{\"a\":1}\n{\"b\":2}\n");

        // nada novo: sem chunk
        assert!(r.read(0.0).chunks.is_empty());

        append(&file, b"{\"c\":3}\n");
        let b = r.read(0.0);
        assert_eq!(b.chunks.len(), 1);
        assert_eq!(b.chunks[0].text, "{\"c\":3}\n");

        // linha incompleta só entra quando completar
        append(&file, b"{\"d\":");
        assert!(r.read(0.0).chunks.is_empty());
        append(&file, b"4}\n");
        let b = r.read(0.0);
        assert_eq!(b.chunks[0].text, "{\"d\":4}\n");
    }

    #[test]
    fn shrunk_file_resets() {
        let (tmp, file) = setup();
        let mut r = LogReader::new(tmp.path());
        append(&file, b"{\"a\":1}\n{\"b\":2}\n");
        r.read(0.0);
        fs::write(&file, b"{\"z\":9}\n").unwrap();
        let b = r.read(0.0);
        assert_eq!(b.chunks.len(), 1);
        assert!(b.chunks[0].reset);
        assert_eq!(b.chunks[0].text, "{\"z\":9}\n");
    }

    #[test]
    fn invalid_utf8_is_lossy() {
        let (tmp, file) = setup();
        let mut r = LogReader::new(tmp.path());
        append(&file, b"ab\xFFcd\n");
        let b = r.read(0.0);
        assert_eq!(b.chunks[0].text, "ab\u{FFFD}cd\n");
    }

    #[test]
    fn old_files_alive_but_not_active() {
        let (tmp, file) = setup();
        append(&file, b"{\"a\":1}\n");
        let old = SystemTime::now() - Duration::from_secs(3600);
        OpenOptions::new()
            .append(true)
            .open(&file)
            .unwrap()
            .set_modified(old)
            .unwrap();
        let floor = (SystemTime::now() - Duration::from_secs(60))
            .duration_since(SystemTime::UNIX_EPOCH)
            .unwrap()
            .as_millis() as f64;
        let mut r = LogReader::new(tmp.path());
        let b = r.read(floor);
        assert_eq!(b.alive, vec![key(&file)]);
        assert!(b.active.is_empty());
        assert!(b.chunks.is_empty());
    }

    #[test]
    fn only_root_star_star_jsonl() {
        let (tmp, file) = setup();
        append(&file, b"x\n");
        fs::write(tmp.path().join("top.jsonl"), b"x\n").unwrap();
        fs::write(tmp.path().join("proj").join("note.txt"), b"x\n").unwrap();
        fs::create_dir(tmp.path().join("proj").join("deep")).unwrap();
        fs::write(tmp.path().join("proj").join("deep").join("d.jsonl"), b"x\n").unwrap();
        let mut r = LogReader::new(tmp.path());
        assert_eq!(r.read(0.0).alive, vec![key(&file)]);
    }

    #[test]
    fn removed_file_is_forgotten() {
        let (tmp, file) = setup();
        let mut r = LogReader::new(tmp.path());
        append(&file, b"x\n");
        r.read(0.0);
        assert!(r.offsets.contains_key(&file));
        fs::remove_file(&file).unwrap();
        let b = r.read(0.0);
        assert!(b.alive.is_empty());
        assert!(r.offsets.is_empty());
    }

    #[test]
    fn missing_root_is_empty() {
        let tmp = tempfile::tempdir().unwrap();
        let mut r = LogReader::new(&tmp.path().join("nope"));
        let b = r.read(0.0);
        assert!(b.alive.is_empty() && b.active.is_empty() && b.chunks.is_empty());
    }
}
