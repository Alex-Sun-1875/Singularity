"""Start the review loop and expose the project library for this session only."""
import bpy
from pathlib import Path

library=Path(__file__).resolve().parents[1]
libraries=bpy.context.preferences.filepaths.asset_libraries
if not any(Path(lib.path).resolve()==library for lib in libraries):
    libraries.new(name='Sword and Fire - Pets',directory=str(library))

def play():
    win=bpy.context.window_manager.windows[0]
    with bpy.context.temp_override(window=win):
        if not win.screen.is_animation_playing:
            bpy.ops.screen.animation_play()
bpy.app.timers.register(play,first_interval=1.4)
