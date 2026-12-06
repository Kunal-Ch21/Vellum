import { Capacitor, registerPlugin } from "@capacitor/core";
/** Native APK exports use Android's share/save sheet instead of unsupported blob downloads. */
export async function saveExport(blob: Blob, fileName: string) {
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
      import("@capacitor/filesystem"),
      import("@capacitor/share"),
    ]);
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    const result = await Filesystem.writeFile({
      path: `exports/${fileName}`,
      data,
      directory: Directory.Cache,
      recursive: true,
    });
    await Share.share({
      title: "Save your Vellum backup",
      url: result.uri,
      dialogTitle: "Save or share your Vellum backup",
    });
  } else {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
}
export async function printDocument() {
  if (Capacitor.isNativePlatform()) {
    await registerPlugin<{ print: () => Promise<void> }>("VellumPrint").print();
  } else window.print();
}
