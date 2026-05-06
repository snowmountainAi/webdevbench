import { jwtDecode } from "jwt-decode";
import { useAuth } from "@/auth/index.tsx";
import type { QwikbuildJwtPayload } from "@shared/types/auth.ts";

const decodeJWT = (jwt: string): QwikbuildJwtPayload => {
  return jwtDecode(jwt);
};

/**
 * Authenticated dashboard / app home.
 */
export function Dashboard() {
  const { authState } = useAuth();

  if (!authState?.jwt) {
    return null;
  }

  const user = decodeJWT(authState.jwt);

  return (
    <div className="flex justify-center items-center min-h-screen">
      <h1 className="text-2xl font-semibold">Hello {user.phone ?? user.email ?? "there"}</h1>
    </div>
  );
}

export default Dashboard;
