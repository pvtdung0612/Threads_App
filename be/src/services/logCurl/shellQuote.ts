/** Bọc chuỗi trong single-quote kiểu bash (Postman import curl). */
export function shQ(s: string): string {
  return `'${String(s).replace(/'/g, `'"'"'`)}'`;
}
