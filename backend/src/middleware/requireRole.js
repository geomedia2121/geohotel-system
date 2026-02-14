export function requireRole(...allowed) {
  return (req, res, next) => {
    const role = req.admin?.role;
    if (!role) return res.status(401).json({ error: "Not authenticated" });

    if (!allowed.includes(role)) {
      return res.status(403).json({ error: "Forbidden: insufficient role" });
    }
    next();
  };
}
