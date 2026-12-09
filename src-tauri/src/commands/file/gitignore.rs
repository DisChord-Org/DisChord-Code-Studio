use std::fs;
use std::path::Path;

use ignore::gitignore::{Gitignore, GitignoreBuilder};

use crate::log_err::LogErr;

pub(super) const GITIGNORE_FILE: &str = ".gitignore";

fn anchor_to_root(line: &str) -> String {
    let trimmed = line.trim_end();
    if trimmed.is_empty() || trimmed.starts_with('#') {
        return line.to_string();
    }

    let (negation, pattern) = match trimmed.strip_prefix('!') {
        Some(rest) => ("!", rest),
        None => ("", trimmed),
    };

    let body = pattern.strip_suffix('/').unwrap_or(pattern);
    if body.is_empty() || body.contains('/') {
        return line.to_string();
    }

    format!("{}/{}", negation, pattern)
}


pub(crate) fn build_gitignore_matcher(root_path: &Path) -> Result<Gitignore, String> {
    let mut builder = GitignoreBuilder::new(root_path);

    if let Ok(contents) = fs::read_to_string(root_path.join(GITIGNORE_FILE)) {
        for line in contents.lines() {
            let _ = builder.add_line(None, &anchor_to_root(line));
        }
    }

    builder.build().log_err("Error al construir el matcher de gitignore")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn anchors_bare_names_to_the_project_root() {
        assert_eq!(anchor_to_root("lib"), "/lib");
        assert_eq!(anchor_to_root("dist/"), "/dist/");
        assert_eq!(anchor_to_root("!keep"), "!/keep");
    }

    #[test]
    fn leaves_comments_blanks_and_paths_alone() {
        assert_eq!(anchor_to_root("# lib"), "# lib");
        assert_eq!(anchor_to_root(""), "");
        assert_eq!(anchor_to_root("src/out"), "src/out");
        assert_eq!(anchor_to_root("/already"), "/already");
    }

    #[test]
    fn matcher_only_ignores_the_root_entry() {
        let root = std::env::temp_dir().join(format!("dischord-gitignore-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        fs::write(root.join(GITIGNORE_FILE), "lib\n").unwrap();

        let matcher = build_gitignore_matcher(&root).unwrap();
        assert!(matcher.matched(root.join("lib"), true).is_ignore());
        assert!(!matcher.matched(root.join("src/lib"), true).is_ignore());

        fs::remove_dir_all(&root).unwrap();
    }
}
