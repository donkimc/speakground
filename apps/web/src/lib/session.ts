import { headers } from "next/headers";

import { getAuth } from "./auth";

export async function getSession() {
  return getAuth().api.getSession({
    headers: await headers(),
    // Browser requests refresh both the database session and its persistent cookie.
    query: { disableRefresh: true },
  });
}
