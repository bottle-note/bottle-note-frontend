export class ApiError extends Error {
  response: Response;

  code: string | null = null;

  meta: Record<string, unknown> | null = null;

  constructor(
    message: string,
    response: Response,
    code?: string,
    meta?: Record<string, unknown>,
  ) {
    super(message);
    this.response = response;
    this.code = code || null;
    this.meta = meta || null;
  }
}
