// Cross-site cookies: the client (e.g. Netlify) and API live on different origins in
// production, so cookies must be SameSite=None; Secure there. Locally (http, same site)
// "lax" keeps working without HTTPS.
const isProd = process.env.NODE_ENV === "production";

const crossSite = isProd ? { sameSite: "none", secure: true } : { sameSite: "lax" };

module.exports = { isProd, crossSite };
