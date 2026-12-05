export async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      headers: { "Content-Type": "application/json", ...options.headers },
    });
  } catch {
    throw new Error(
      "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.",
    );
  }
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.erro || "Não foi possível concluir a operação.");
  return data;
}
export const create = (path, data) =>
  request(path, { method: "POST", body: JSON.stringify(data) });
export const update = (path, data) =>
  request(path, { method: "PUT", body: JSON.stringify(data) });
export const patch = (path, data) =>
  request(path, { method: "PATCH", body: JSON.stringify(data) });
export const remove = (path) => request(path, { method: "DELETE" });
