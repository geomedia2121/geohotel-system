import jwt from "jsonwebtoken";

export function signAdmin(admin) {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is missing");

  return jwt.sign(
    {
      id: admin.id,
      email: admin.email,
      role: admin.role || "staff",
      name: admin.name || "",
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

export function verifyToken(token) {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is missing");
  return jwt.verify(token, process.env.JWT_SECRET);
}
