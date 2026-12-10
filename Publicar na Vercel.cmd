@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
set "project=caveiraprontaresposta"
set "domain=%project%.vercel.app"
set "result=%TEMP%\caveira-deploy-%RANDOM%-%RANDOM%.txt"

echo Abra o link que a Vercel mostrar e confirme o codigo no navegador.
echo Mantenha esta janela aberta. O deploy inicia depois da autorizacao.
call vercel.cmd login
if errorlevel 1 goto :failed

echo Publicando o projeto %project%...
call vercel.cmd deploy --prod --project "%project%" --create-if-missing --yes > "%result%"
if errorlevel 1 goto :failed
set "deployment="
set /p "deployment="<"%result%"
if not defined deployment goto :missing_url
echo Deploy criado em %deployment%
call vercel.cmd alias set "%deployment%" "%domain%"
if errorlevel 1 goto :failed

echo Site publicado em https://%domain%
if exist "%result%" del /q "%result%"
popd
pause
exit /b 0

:missing_url
echo Confira o deploy no painel da Vercel. A CLI nao retornou a URL para vincular o dominio.
:failed
if exist "%result%" type "%result%"
if exist "%result%" del /q "%result%"
echo Confira a mensagem da Vercel acima.
popd
pause
exit /b 1
