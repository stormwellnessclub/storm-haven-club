import { Navigate, useLocation } from "react-router-dom";

/** Members shared /join?ref=CODE links; send them to /apply with the referral code intact. */
export default function JoinRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={`/apply${search}${hash}`} replace />;
}
