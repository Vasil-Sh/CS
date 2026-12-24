import { act, render, screen } from "@testing-library/react";
import { UserName } from "@/components/shell/UserName";

const save = (showUsername: boolean) =>
  act(() => {
    localStorage.setItem(
      "user_gus_profile_prefs",
      JSON.stringify({ showUsername }),
    );
    window.dispatchEvent(new Event("mq-prefs"));
  });

describe("UserName", () => {
  it("shows the name by default and blurs a stand-in when switched off", () => {
    localStorage.clear();
    const { container } = render(<UserName username="gus" />);
    expect(container).toHaveTextContent("@gus");
    save(false);
    expect(container).not.toHaveTextContent("gus");
    expect(screen.getByText("Юзернейм приховано")).toBeInTheDocument();
    save(true);
    expect(container).toHaveTextContent("@gus");
  });
});
