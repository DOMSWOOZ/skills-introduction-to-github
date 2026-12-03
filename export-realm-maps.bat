@echo off
setlocal
set "UNMINED=C:\Users\souls\.gemini\antigravity\brain\49ef58c9-fb55-4749-bb60-3f027c583c51\scratch\unmined\unmined-cli_0.20.11-dev_win-64bit\unmined-cli.exe"
set "WORLD_DIR=C:\Users\souls\AppData\Roaming\Minecraft Bedrock\Users\16914474525563813195\games\com.mojang\minecraftWorlds\1MRJDiZnzBM="
set "OUT_DIR=%~dp0assets\map"

if not exist "%OUT_DIR%" mkdir "%OUT_DIR%"

echo [1/4] Rendering Overworld Daylight Map (1:1 Block Scale, 2560x2560)...
"%UNMINED%" image render --world="%WORLD_DIR%" --output="%OUT_DIR%\overworld-day.png" --area="b(-512,-1024,2560,2560)" --zoom=0 --shadows=3do --background=#0A0A0C -c

echo [2/5] Rendering Overworld Night & Underground Y-Slices (Y=55, Y=0)...
"%UNMINED%" image render --world="%WORLD_DIR%" --output="%OUT_DIR%\overworld-night.png" --area="b(-512,-1024,2560,2560)" --zoom=0 --shadows=3do --night=true --background=#070709 -c
"%UNMINED%" image render --world="%WORLD_DIR%" --output="%OUT_DIR%\overworld-y55.png" --area="b(-512,-1024,2560,2560)" --topY=55 --zoom=0 --shadows=2d --background=#0A0A0C -c
"%UNMINED%" image render --world="%WORLD_DIR%" --output="%OUT_DIR%\overworld-y0.png" --area="b(-512,-1024,2560,2560)" --topY=0 --zoom=0 --shadows=2d --background=#08080A -c

echo [3/4] Rendering Nether Multi-Floor Slices (Y=122, Y=75, Y=35)...
"%UNMINED%" image render --world="%WORLD_DIR%" --output="%OUT_DIR%\nether-y122.png" --dimension=-1 --topY=122 --area="b(-512,-512,1024,1024)" --zoom=0 --shadows=2d --background=#12060A -c 2>nul
"%UNMINED%" image render --world="%WORLD_DIR%" --output="%OUT_DIR%\nether-y75.png" --dimension=-1 --topY=75 --area="b(-512,-512,1024,1024)" --zoom=0 --shadows=2d --background=#12060A -c 2>nul
"%UNMINED%" image render --world="%WORLD_DIR%" --output="%OUT_DIR%\nether-y35.png" --dimension=-1 --topY=35 --area="b(-512,-512,1024,1024)" --zoom=0 --shadows=2d --background=#12060A -c 2>nul

echo [4/4] Extracting Overworld Water Mask & Converting All Layers to Lossless WebP...
python "%~dp0scripts\extract-water-layer.py"

echo.
echo Done! All Realm Map .WEBP & .PNG Layers Ready for Vercel in %OUT_DIR%
pause
