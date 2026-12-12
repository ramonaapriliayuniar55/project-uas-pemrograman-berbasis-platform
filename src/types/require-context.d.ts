// Metro (Expo) mendukung require.context untuk memuat semua file di satu folder.
interface NodeRequire {
  context(
    path: string,
    deep?: boolean,
    filter?: RegExp,
  ): {
    keys(): string[];
    (id: string): unknown;
  };
}
