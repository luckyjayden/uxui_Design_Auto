import { createHashRouter, Navigate, useParams, type RouteObject } from "react-router-dom";
import { Shell } from "./Shell";
import { ScreenView } from "./screens/ScreenView";
import { projectIds } from "./data/load";

/* 화면 간 이동은 ia.json의 transitions가 정한다. 여기서는 화면마다 경로를 잡고,
 * 어느 자리를 누르면 어디로 가는지는 screens/transitions.ts가 영역에 건다.
 * 주소의 모양도 거기 pathTo가 쥔다 — 두 곳이 다르면 길이 끊긴다.
 *
 * **주소는 `ia.json`에 기대지 않는다.** 0.4.0까지는 `screenIds()`(그 값을 `ia.json`에서
 * 읽는다)로 화면마다 길을 냈다. 그러면 `ia.json`을 읽지 못한 프로젝트에서 SCR-004로
 * 가는 주소 자체가 생기지 않아 SCR-004-A08의 '읽지 못했습니다'를 볼 길이 없었다
 * (구현 검증 0.3.0 8절 (1)). 이제 `:screenId`를 그대로 받아 그 화면 파일을 그린다.
 * 화면 파일이 없으면 ScreenView가 '읽지 못했습니다'를 보인다. 길을 지어내지 않는다.
 *
 * HashRouter를 쓰는 까닭은 정적 호스팅에서 서버 설정 없이 돌아야 하기 때문이다.
 * BrowserRouter는 새로고침할 때 서버가 모든 경로를 index.html로 보내 줘야 한다. */

const pilot = projectIds()[0] ?? "ux-ai-studio";

/** 주소의 화면 ID로 그 화면을 연다. 화면이 바뀌면 고른 것을 들고 가지 않도록 새로 세운다. */
export function ScreenRoute() {
  const { screenId = "" } = useParams();
  return <ScreenView key={screenId} screenId={screenId} />;
}

/** 길의 표. 시험이 메모리 라우터로 같은 표를 띄워 본다. */
export const routes: RouteObject[] = [
  {
    path: "/",
    element: <Shell />,
    children: [
      { index: true, element: <Navigate to={`/${pilot}`} replace /> },
      { path: ":projectId", element: <ScreenView screenId="SCR-001" /> },
      { path: ":projectId/:screenId", element: <ScreenRoute /> },
    ],
  },
];

export const router = createHashRouter(routes);
