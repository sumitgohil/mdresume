import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ResumeTabs } from "../../src/components/ResumeTabs";
import { DEFAULT_SETTINGS, useResumeStore } from "../../src/store/resumeStore";

const initialState = useResumeStore.getState();

describe("ResumeTabs", () => {
  beforeEach(() => {
    useResumeStore.setState({
      ...initialState,
      resumes: {
        one: { id: "one", name: "Platform", markdown: "## Summary", theme: "crisp", settings: { ...DEFAULT_SETTINGS }, updatedAt: 1 },
        two: { id: "two", name: "Backend", markdown: "## Summary", theme: "crisp", settings: { ...DEFAULT_SETTINGS }, updatedAt: 1 },
      },
      order: ["one", "two"], activeId: "one",
    });
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  it("switches, duplicates, creates, and closes resume tabs", async () => {
    const user = userEvent.setup();
    render(<ResumeTabs />);
    await user.click(screen.getByText("Backend"));
    expect(useResumeStore.getState().activeId).toBe("two");
    await user.click(screen.getAllByTitle("Duplicate")[1]);
    expect(useResumeStore.getState().order).toHaveLength(3);
    await user.click(screen.getByTitle("New resume tab"));
    expect(useResumeStore.getState().order).toHaveLength(4);
    await user.click(screen.getAllByTitle("Close")[0]);
    expect(useResumeStore.getState().order).toHaveLength(3);
  });
});
