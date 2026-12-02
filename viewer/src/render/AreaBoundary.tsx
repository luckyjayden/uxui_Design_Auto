import { Component, type ReactNode } from "react";

/* 영역 하나가 던진 예외를 그 자리에서 멈춰 세운다.
 *
 * **한 영역이 죽어도 나머지는 선다.** 경계가 없으면 블록 하나가 던진 예외가
 * React의 트리를 거슬러 올라가 화면 전체를 비운다. 09 impl-qa가 SCR-008에서
 * 본 것이 그것이다 — `counts`가 비어 A02가 던지자 영역 여덟이 한꺼번에
 * 사라졌고, 블록이 다 있는 일곱 자리까지 함께 잃었다.
 *
 * 경계는 **고치지 않는다.** 무엇이 어디서 터졌는지 그 자리에 적고 넘긴다
 * (POL-004). 값을 지어내 메우거나 블록을 다른 것으로 바꿔 끼우지 않는다.
 *
 * `children`을 함수로 받는 까닭은 영역의 `<section>`까지 경계 안에 두기
 * 위해서다. 그래야 터진 자리도 `data-area-id`를 그대로 들고 서서 영역의
 * 수와 차례가 흔들리지 않는다(POL-014). */

interface Props {
  /** 이 자리가 맡은 영역. 영역이 바뀌면 앞서 터진 기억을 버린다. */
  areaId: string;
  children: (error: Error | null) => ReactNode;
}

interface State {
  error: Error | null;
}

export class AreaBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidUpdate(prev: Props) {
    // 다른 영역을 맡게 되면 앞 영역이 터진 것을 끌고 가지 않는다.
    if (prev.areaId !== this.props.areaId && this.state.error !== null) {
      this.setState({ error: null });
    }
  }

  render() {
    return this.props.children(this.state.error);
  }
}
