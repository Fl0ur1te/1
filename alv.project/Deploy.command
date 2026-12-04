#!/bin/bash
# Двойной клик: выкладывает эту папку на Vercel (тот же адрес сайта).
cd "$(dirname "$0")" || exit 1
pause() { read -n 1 -s -r -p "Нажмите любую клавишу, чтобы закрыть..."; echo; }
echo "=== Cosmic Hub: выкладка на Vercel ==="
if ! command -v node >/dev/null 2>&1; then
  echo "Не найден Node.js. Установите версию LTS с https://nodejs.org и запустите файл снова."
  pause; exit 1
fi
# --- картинки планет и фона (качаются один раз) ---
B=https://d2ol7oe51mr4n9.cloudfront.net/user_3MLVYcisjlpx8vGYunK4vQUm5YE
mkdir -p img
get() { # имя файла, адрес
  if [ -s "img/$1" ] && [ "$(wc -c < "img/$1")" -gt 100000 ]; then return 0; fi
  echo "  скачиваю $1 ..."
  curl -fsSL --retry 3 -o "img/$1.part" "$2" && mv "img/$1.part" "img/$1" || { echo "  НЕ УДАЛОСЬ: $1"; rm -f "img/$1.part"; }
}
echo "Загружаю текстуры планет (первый раз ~10 МБ)..."
get tex-centauri.jpg $B/db02a6b9-d42b-403f-a15a-ec502df69b4a.jpg
get tex-io.jpg       $B/2f2c0e39-dfc5-4d29-a58f-4ce54b9b3950.jpg
get tex-alioth.jpg   $B/541832f5-7b5c-42f2-a641-e204e62bbf67.jpg
get tex-cipher.jpg   $B/d84aaadb-08ed-49fb-94fa-845065cab752.jpg
get tex-airglow.jpg  $B/73e62c72-d68d-4a0f-9909-02c8e919cbcb.jpg
get tex-antares.jpg  $B/7408d086-5c8a-466f-9560-9a27825349fc.jpg
get tex-proxima.jpg  $B/33083bd4-e429-4df4-b10c-92cecc9a3fa7.jpg
get tex-sky.jpg      $B/194c8741-97c9-47b7-8320-3abf6a399e77.jpg
get scene-orbit-3840.jpg       $B/7bda5289-bb30-4386-9f59-ae0ff0be09f7.jpg
get scene-orbit-1920.jpg       $B/dcb91e57-d258-41b2-97bf-891226c84057.jpg
get scene-launch-3840.jpg      $B/fe64031c-bde7-490d-877e-ccef5ed52a79.jpg
get scene-launch-1920.jpg      $B/d1332f52-b75d-40db-ab10-c3ebe66e356c.jpg
get scene-observatory-3840.jpg $B/e2d2c5d3-021c-4b74-88aa-186cdd7bc7e8.jpg
get scene-observatory-1920.jpg $B/c8cbbb52-23ac-4d18-8982-2f4852b2b724.jpg
get scene-aurora-3840.jpg      $B/b9fbe682-5dc3-46b2-8ba2-ababa45ce164.jpg
get scene-aurora-1920.jpg      $B/9ee44bae-7e9b-4473-b699-aa68d46cb429.jpg
get scene-tools-3840.jpg       $B/9a177774-87be-4a3f-9146-796255cb9873.jpg
get scene-tools-1920.jpg       $B/41ec9178-01fe-4106-ac9e-0c2300c693c6.jpg
echo
VC="npx --yes vercel@latest"
if ! $VC whoami >/dev/null 2>&1; then
  echo
  echo "Шаг 1 из 2: вход в Vercel."
  echo "Выберите «Continue with Email» или тот способ, которым вы входите на vercel.com,"
  echo "и подтвердите вход в браузере."
  echo
  $VC login || { echo "Вход не удался."; pause; exit 1; }
fi
echo
echo "Шаг 2 из 2: выкладка."
echo "Если спросит 'Link to existing project?' — ответьте Y и выберите ваш проект."
echo
if $VC --prod; then
  echo
  echo "=== ГОТОВО: сайт выложен. Адрес Production — в строках выше. ==="
else
  echo
  echo "=== ОШИБКА: сайт НЕ выложен. Пришлите мне скриншот этого окна. ==="
fi
pause
