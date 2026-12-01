# Running UPI Shield as a Desktop Application (.exe)

This guide shows you three easy ways to run UPI Shield like a desktop `.exe` application on Windows, Mac, or Linux.

---

## Option 1: 1-Click Launcher (`run-windows.bat`) — No Compilation Needed!

We have included a pre-configured 1-click launcher for Windows:

1. Make sure Node.js **20.19+ or 22.12+** is installed.
2. Locate **`run-windows.bat`** in the project folder.
3. Double-click it, or run `run-windows.bat` from Command Prompt opened in the project folder.
4. It will automatically:
   - Check if Node.js is installed.
   - Install packages if running for the first time (pnpm, or npm as a fallback).
   - Open UPI Shield in your default browser when the server is ready.
5. Keep the Command Prompt window open while using the app. Press **Ctrl+C** there to stop it.

---

## Option 2: Install as a Native Desktop App (via Browser / PWA)

You can run UPI Shield as a standalone desktop window (with its own Windows taskbar icon, Start Menu entry, and without browser URL bars) using Chrome, Microsoft Edge, or Brave:

1. Open the application in Google Chrome or Microsoft Edge.
2. In the browser address bar, click the **Install App** icon (looks like a monitor or download symbol on the right side of the address bar), or open the browser menu (**...**) and select **"Install UPI Shield"** or **"Apps" > "Install this site as an app"**.
3. Click **Install**.
4. UPI Shield will now run in its own standalone desktop window and can be launched directly from your Windows Desktop or Start Menu!

---

## Option 3: Package as a Standalone Windows Executable (.exe) via Electron

If you want to compile UPI Shield into an actual `.exe` installer or portable executable:

### Prerequisites
Make sure you have Node.js installed on your computer.

### Steps

1. In your terminal or command prompt, install Electron and electron-builder:
   ```bash
   npm install --save-dev electron electron-builder
   ```

2. Test running the app in an Electron desktop window:
   ```bash
   npm run electron
   ```

3. Build the Windows `.exe` executable:
   ```bash
   npm run build:exe
   ```

4. Your standalone Windows `.exe` will be generated in the **`dist_electron/`** (or `dist/`) folder, ready to be copied and run on any Windows machine!
