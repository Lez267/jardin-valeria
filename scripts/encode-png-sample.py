#!/usr/bin/env python3
"""Encode the original 12-second PNG sample with x264, preserving the PNG reference."""
import argparse
import json
import pathlib
import shutil
import subprocess

p = argparse.ArgumentParser(description=__doc__)
p.add_argument('--ffmpeg', required=True, help='FFmpeg binary with libx264 support')
p.add_argument('--frames', type=pathlib.Path, default=pathlib.Path('/tmp/jardin-exports'))
p.add_argument('--output', type=pathlib.Path, required=True)
a = p.parse_args()
repo = pathlib.Path(__file__).resolve().parents[1]
base = 'horizontal-prueba-12s-4k'
for frame in range(720):
    file = a.frames / f'{base}-f{frame:04d}.png'
    if not file.is_file():
        raise SystemExit(f'Missing original frame: {file}')
a.output.parent.mkdir(parents=True, exist_ok=True)
# The PNG frames are the originals, not frames decoded from an earlier MP4.
subprocess.run([
    a.ffmpeg, '-hide_banner', '-y', '-framerate', '60', '-i', str(a.frames / f'{base}-f%04d.png'),
    '-i', str(repo / 'public/jardin.mp3'), '-map', '0:v:0', '-map', '1:a:0',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-c:a', 'aac', '-b:a', '192k', '-t', '12', '-movflags', '+faststart', str(a.output),
], check=True)
info = json.loads(subprocess.check_output([
    'ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(a.output),
]))
video = next(s for s in info['streams'] if s['codec_type'] == 'video')
assert (video['width'], video['height'], video['r_frame_rate'], int(video['nb_frames'])) == (3840, 2160, '60/1', 720)
assert any(s['codec_type'] == 'audio' for s in info['streams'])
reference = a.output.with_suffix('.original-8s.png')
shutil.copyfile(a.frames / f'{base}-f0480.png', reference)
print(json.dumps({'video': str(a.output), 'original_8s': str(reference), 'frames': 720, 'fps': 60}))
