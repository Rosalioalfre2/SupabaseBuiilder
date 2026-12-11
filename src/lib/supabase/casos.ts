// camelCase (frontend) <-> snake_case (Postgres). Las respuestas de Spring salían en camelCase.
export type Fila = Record<string, unknown>;

const aCamel = (s: string) => s.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
const aSnake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

export function camel<T = unknown>(v: unknown): T {
  if (Array.isArray(v)) return v.map((x) => camel(x)) as T;
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [aCamel(k), camel(x)])) as T;
  }
  return v as T;
}

/** Solo las claves permitidas, en snake_case; "" pasa a null para que los CHECK y los índices únicos no fallen. */
export function snake(v: Fila, permitidas: string[]): Fila {
  const salida: Fila = {};
  for (const k of permitidas) {
    if (!(k in v) || v[k] === undefined) continue;
    const x = v[k];
    salida[aSnake(k)] = typeof x === "string" ? (x.trim() === "" ? null : x.trim()) : x;
  }
  return salida;
}
