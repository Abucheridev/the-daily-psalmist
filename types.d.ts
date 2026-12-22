declare module "*.css";
declare module "next/navigation" {
  export function useParams<T extends Record<string, string | string[]>>(): T;
}
