import { fireEvent, render } from "@testing-library/react";
import { useSwipeClose } from "@/hooks/useSwipeClose";

function Sheet() {
  const ref = useSwipeClose(() => {});
  return (
    <div ref={ref} data-testid="sheet">
      <div data-testid="body" style={{ overflowY: "auto" }}>
        <input aria-label="name" />
      </div>
      <footer />
    </div>
  );
}

it("brings the focused field into view above the keyboard", async () => {
  vi.useFakeTimers();
  const { getByTestId, getByLabelText } = render(<Sheet />);
  const body = getByTestId("body");
  const input = getByLabelText("name");
  Object.defineProperty(body, "scrollHeight", { value: 900 });
  Object.defineProperty(body, "clientHeight", { value: 200 });
  body.getBoundingClientRect = () => ({ top: 100, height: 200 }) as DOMRect;
  input.getBoundingClientRect = () => ({ top: 480, height: 40 }) as DOMRect;
  input.focus();
  fireEvent.focusIn(input);
  vi.advanceTimersByTime(100);
  expect(body.scrollTop).toBe(0); // no keyboard, nothing moves
  getByTestId("sheet").setAttribute("data-kb-open", "");
  fireEvent.focusIn(input);
  vi.advanceTimersByTime(100);
  expect(body.scrollTop).toBe(300); // the middle of the block
  vi.useRealTimers();
});
