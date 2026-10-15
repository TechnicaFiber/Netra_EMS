@echo off
REM Define variables
set IMAGE_NAME=ems_be
set TAR_FILE=%IMAGE_NAME%.tar
set TARGET_DIR=..\EMS

REM Check if Dockerfile exists
if not exist Dockerfile (
    echo Dockerfile not found!
    exit /b 1
)

REM Build the Docker image
echo Building Docker image %IMAGE_NAME%...
docker build -t %IMAGE_NAME% .

REM Check if the build was successful
if %ERRORLEVEL% neq 0 (
    echo Docker build failed!
    exit /b %ERRORLEVEL%
)

REM Save the Docker image to a tar file
echo Saving Docker image to %TAR_FILE%...
docker save -o %TAR_FILE% %IMAGE_NAME%

REM Check if the save was successful
if %ERRORLEVEL% neq 0 (
    echo Docker save failed!
    exit /b %ERRORLEVEL%
)

REM Ensure the target directory exists
if not exist %TARGET_DIR% (
    echo Target directory %TARGET_DIR% does not exist, creating it...
    mkdir %TARGET_DIR%
)

REM Move the tar file to the target directory
echo Moving %TAR_FILE% to %TARGET_DIR%...
move %TAR_FILE% %TARGET_DIR%

REM Check if the move was successful
if %ERRORLEVEL% neq 0 (
    echo Move failed!
    exit /b %ERRORLEVEL%
)

echo Docker image %IMAGE_NAME% has been built, saved as %TAR_FILE%, and moved to %TARGET_DIR%.
pause
