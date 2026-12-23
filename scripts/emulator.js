// FreeFridgie в Android-емуляторі на ПК: npm run emulator
// Запускає віртуальний телефон, за потреби ставить APK з release/ і відкриває застосунок.
const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const SDK = process.env.ANDROID_HOME || 'C:\\Android\\Sdk';
const AVD = 'FreeFridgie';
const PACKAGE = 'com.freefridgie.app';
const APK = path.resolve('release', 'FreeFridgie-preview.apk');
const BOOT_TIMEOUT_MS = 5 * 60 * 1000;

const exe = process.platform === 'win32' ? '.exe' : '';
const adbPath = path.join(SDK, 'platform-tools', `adb${exe}`);
const emulatorPath = path.join(SDK, 'emulator', `emulator${exe}`);
const reinstall = process.argv.includes('--reinstall');

function stop(message) {
  console.error(message);
  process.exit(1);
}

const adb = (...args) => spawnSync(adbPath, args, { encoding: 'utf8' });

/** Серійний номер запущеного емулятора; під'єднаний справжній телефон не чіпаємо. */
function findEmulator() {
  const match = /^(emulator-\d+)\s+device$/m.exec(adb('devices').stdout ?? '');
  return match?.[1];
}

async function main() {
  if (!fs.existsSync(adbPath) || !fs.existsSync(emulatorPath)) {
    stop(`Не знайдено Android SDK у ${SDK}. Вкажіть шлях у змінній ANDROID_HOME.`);
  }

  if (!findEmulator()) {
    const check = spawnSync(emulatorPath, ['-accel-check'], { encoding: 'utf8' });
    if (check.status !== 0) {
      stop(`${check.stdout}\nПрискорення недоступне. Перезавантажте ПК і спробуйте ще раз.`);
    }
    console.log('Запускаю віртуальний телефон (до хвилини-двох)…');
    // Без знімків пам'яті: після перезавантаження ПК телефон зі знімка зависає. Дані зберігаються й так.
    const args = ['-avd', AVD, '-no-snapshot'];
    const child = spawn(emulatorPath, args, { detached: true, stdio: 'ignore' });
    child.on('exit', (code) => stop(`Емулятор закрився (код ${code}).`));
    child.unref();
  }

  const deadline = Date.now() + BOOT_TIMEOUT_MS;
  let serial;
  for (;;) {
    serial = findEmulator();
    if (serial && adb('-s', serial, 'shell', 'getprop', 'sys.boot_completed').stdout.trim() === '1') break;
    if (Date.now() > deadline) stop('Віртуальний телефон не завантажився за 5 хвилин.');
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  const installed = adb('-s', serial, 'shell', 'pm', 'path', PACKAGE).stdout.includes('package:');
  if (!installed || reinstall) {
    if (!fs.existsSync(APK))
      stop(`Немає файлу ${APK}. Зберіть APK для емулятора: npx eas-cli build -p android --profile emulator`);
    console.log('Встановлюю FreeFridgie…');
    const result = adb('-s', serial, 'install', '-r', APK);
    if (result.status !== 0) stop(`Не вдалося встановити APK:\n${result.stdout}${result.stderr}`);
  }

  const start = ['shell', 'monkey', '-p', PACKAGE, '-c', 'android.intent.category.LAUNCHER', '1'];
  if (adb('-s', serial, ...start).status !== 0) stop('Не вдалося відкрити FreeFridgie.');
  console.log('Готово: FreeFridgie відкрито у віртуальному телефоні.');
  process.exit(0);
}

void main();
