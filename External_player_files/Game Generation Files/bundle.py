"""
bundle.py — Fusionne tous les fichiers JS dans index.html pour créer
            un fichier HTML autonome (game_bundle.html) envoyable à n'importe qui.

Usage :
    Double-clic sur generer_bundle.bat
    ou : python bundle.py
    -> génère External_player_files/game_bundle.html
"""

import re
import os

# Ce fichier est dans : External_player_files/Game Generation Files/
# On remonte 3 niveaux pour atteindre la racine Tower_game/
ROOT       = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
GAME_DIR   = os.path.join(ROOT, 'game')
HTML_SRC   = os.path.join(GAME_DIR, 'index.html')
OUTPUT_DIR = os.path.join(ROOT, 'External_player_files')
OUTPUT     = os.path.join(OUTPUT_DIR, 'game_bundle.html')

def inline_scripts(html: str, base_dir: str) -> str:
    """Remplace chaque <script src="..."> par le contenu JS inline."""
    def replacer(match):
        src  = match.group(1)
        path = os.path.normpath(os.path.join(base_dir, src))
        try:
            with open(path, encoding='utf-8') as f:
                code = f.read()
            return f'<script>\n{code}\n</script>'
        except FileNotFoundError:
            print(f'  [WARN] Fichier introuvable : {path}')
            return match.group(0)
    return re.sub(r'<script\s+src="([^"]+)"></script>', replacer, html)

def main():
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    with open(HTML_SRC, encoding='utf-8') as f:
        html = f.read()

    html = inline_scripts(html, GAME_DIR)

    with open(OUTPUT, 'w', encoding='utf-8') as f:
        f.write(html)

    size_kb = os.path.getsize(OUTPUT) / 1024
    print(f'[OK] {OUTPUT}  ({size_kb:.1f} Ko)')
    print("     -> Envoyez uniquement game_bundle.html. Il s'ouvre dans n'importe quel navigateur.")

if __name__ == '__main__':
    main()
