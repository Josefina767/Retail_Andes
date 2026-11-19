function readToken(request) {
  if (request.method === "GET") return request.query?.token;

  const body = request.body;
  if (body && typeof body === "object") return body.token;
  if (typeof body === "string") return new URLSearchParams(body).get("token");
  if (Buffer.isBuffer(body)) return new URLSearchParams(body.toString("utf8")).get("token");
  return undefined;
}

module.exports = function flowReturn(request, response) {
  response.setHeader("Cache-Control", "no-store, max-age=0");
  response.setHeader("X-Content-Type-Options", "nosniff");

  if (!["POST", "GET"].includes(request.method)) {
    response.setHeader("Allow", "GET, POST");
    return response.status(405).send("Método no permitido");
  }

  const token = readToken(request);
  if (typeof token !== "string" || !/^[a-zA-Z0-9-]{8,100}$/.test(token)) {
    return response.status(400).send("No se recibió un token de Flow válido.");
  }

  const destination = `https://retail-six-xi.vercel.app/?token=${encodeURIComponent(token)}`;
  response.setHeader("Location", destination);
  return response.status(303).end();
};
