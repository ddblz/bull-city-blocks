import { useEffect, useState } from "react";
import { HowToPlay } from "./HowToPlay";
import { Landing } from "./Landing";
import { RoomPage } from "./RoomPage";
import { parseRoute } from "./route";

/** Hash routes (route.ts): a room link is all players need. */
export function App() {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  useEffect(() => {
    const onHash = () => {
      setRoute(parseRoute(location.hash));
      scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  if (route.page === "room") return <RoomPage room={route.id} />;
  return route.page === "how-to-play" ? <HowToPlay /> : <Landing />;
}
