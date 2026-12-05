export class AppError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  let status = error.status || 500;
  let message = error.message;
  if (error.type === "entity.parse.failed") {
    status = 400;
    message = "O corpo da requisição deve conter JSON válido.";
  } else if (error.type === "entity.too.large") {
    status = 413;
    message = "A requisição excede o limite de 100 KB.";
  } else if (error.code === "23505") {
    status = 409;
    message = "Já existe um cliente com este e-mail.";
  } else if (["23503", "23001"].includes(error.code)) {
    status = 409;
    message = "Este registro está vinculado a pedidos e não pode ser excluído.";
  } else if (error.code === "23514" || error.code === "22003") {
    status = 422;
    message = "Os valores informados excedem os limites permitidos.";
  } else if (["40P01", "40001", "55P03", "57014"].includes(error.code)) {
    status = 409;
    message = "Outro atendimento está alterando esses dados. Tente novamente.";
  }
  if (status >= 500) {
    console.error("Falha interna na API.", {
      code: error.code || "INTERNAL_ERROR",
    });
    message =
      "Não foi possível concluir a operação. Tente novamente em instantes.";
  }
  res
    .status(status)
    .json({
      erro: message,
      ...(error.details && status < 500 ? { detalhes: error.details } : {}),
    });
}
