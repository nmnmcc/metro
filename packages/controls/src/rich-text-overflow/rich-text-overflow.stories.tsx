import type { Meta, StoryObj } from "@storybook/react-vite";
import { createRef, useRef, useState } from "react";
import type { CSSProperties, ReactElement, RefObject } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { Button } from "../button/button.js";
import { RichText } from "../rich-text/rich-text.js";
import { Article, articleParagraphs, articleText, spokenText } from "../rich-text/rich-text.stories.js";
import { RichTextOverflow } from "./rich-text-overflow.js";

const meta = {
  title: "Controls/Rich text/RichTextOverflow",
  component: RichTextOverflow,
  parameters: { layout: "padded" },
} satisfies Meta<typeof RichTextOverflow>;

export default meta;
type Story = StoryObj<typeof meta>;

const pan: CSSProperties = {
  display: "flex",
  alignItems: "flex-start",
  gap: "var(--metro-list-gap)",
  overflowX: "auto",
  paddingBlockEnd: "var(--metro-grid)",
};

/** Boxes of the chain in reading order: their content elements. */
function boxes(canvasElement: HTMLElement): HTMLElement[] {
  return [...canvasElement.querySelectorAll<HTMLElement>(".metro-rich-text, .metro-rich-text-overflow")];
}

/** The box at `index` in reading order; fails the test when it is missing. */
function boxAt(canvasElement: HTMLElement, index: number): HTMLElement {
  const box = boxes(canvasElement).at(index);
  if (!box) throw new TypeError(`Missing box ${index}`);
  return box;
}

/** The content element of a box, which holds its part of the text. */
function contentOf(box: Element): HTMLElement {
  const content = box.querySelector(".metro-rich-text-content");
  if (!(content instanceof HTMLElement)) throw new TypeError("Missing box content");
  return content;
}

/** A computed CSS length in px as a number. */
function px(value: string): number {
  return Number(value.replace(/px$/u, ""));
}

/** Two animation frames: the next layout after any pending re-flow. */
async function nextLayout(): Promise<void> {
  await new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  });
}

/** Every box shows a part, the parts read as the whole article once and in order, and each part fits its box. */
async function expectFlow(canvasElement: HTMLElement, filled: number): Promise<void> {
  const chain = boxes(canvasElement);
  // Fonts finishing loading re-flow the chain on the next frame; measure once layout has settled.
  await document.fonts.ready;
  await nextLayout();
  await waitFor(() => {
    const parts = chain.map((box) => spokenText(contentOf(box)));
    expect(parts.slice(0, filled).every((part) => part.length > 0)).toBe(true);
    expect(parts.join("")).toBe(articleText);
  });
  // Each part fits its box (clipped boxes cut their part on purpose).
  await Promise.all(
    chain
      .filter((box) => !("clipped" in box.dataset))
      .map((box) => {
        const style = getComputedStyle(box);
        const available = box.clientHeight - px(style.paddingBlockStart) - px(style.paddingBlockEnd);
        return waitFor(() =>
          expect(contentOf(box).getBoundingClientRect().height).toBeLessThanOrEqual(available + 0.5),
        );
      }),
  );
  // Boxes break between words or paragraphs, never inside a word.
  const paragraphStarts = new Set(
    articleParagraphs.map((_, index) => articleParagraphs.slice(0, index).join("").length),
  );
  const isBreak = (offset: number): boolean =>
    /\s/u.test(articleText[offset - 1] ?? "") || /\s/u.test(articleText[offset] ?? "") || paragraphStarts.has(offset);
  let offset = 0;
  const inside: number[] = [];
  for (const box of chain.slice(0, -1)) {
    offset += spokenText(contentOf(box)).length;
    if (offset > 0 && offset < articleText.length && !isBreak(offset)) inside.push(offset);
  }
  await expect(inside).toEqual([]);
}

function Chain({
  onLinkClick,
  widths,
}: {
  onLinkClick?: () => void;
  widths?: readonly [string, string, string];
}): ReactElement {
  const second = useRef<HTMLDivElement>(null);
  const third = useRef<HTMLDivElement>(null);
  const [a = "17rem", b = "11rem", c = "22rem"] = widths ?? [];
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users can pan the columns
    <section style={pan} tabIndex={0} aria-label="Article">
      <RichText regions={[second, third]} textIndent={20} style={{ inlineSize: a, blockSize: "15rem", flex: "none" }}>
        <Article {...(onLinkClick ? { onLinkClick } : {})} />
      </RichText>
      <RichTextOverflow
        ref={second}
        style={{ inlineSize: b, blockSize: "22rem", marginBlockStart: "4rem", flex: "none" }}
      />
      <RichTextOverflow
        ref={third}
        style={{ inlineSize: c, blockSize: "30rem", paddingInline: "1rem", flex: "none" }}
      />
    </section>
  );
}

/** Three regions of different widths, heights, offsets and padding: the article continues from one to the next. */
export const ChainOfThreeUnequalRegions: Story = {
  render: () => <Chain />,
  play: async ({ canvasElement }) => {
    await expectFlow(canvasElement, 3);
    const first = boxAt(canvasElement, 0);
    const second = boxAt(canvasElement, 1);
    const third = boxAt(canvasElement, 2);
    await expect(first).toHaveAttribute("data-overflowing");
    await expect(second).toHaveAttribute("data-overflowing");
    await expect(third).not.toHaveAttribute("data-overflowing");
    await expect(first).toHaveAttribute("aria-flowto", second.id);
    await expect(second).toHaveAttribute("aria-flowto", third.id);
    // A paragraph split between regions keeps its indent only where it starts.
    const continued = canvasElement.querySelector("[data-metro-continued]");
    if (continued) await expect(getComputedStyle(continued).textIndent).toBe("0px");
  },
};

function Resizable(): ReactElement {
  const [narrow, setNarrow] = useState(false);
  return (
    <div className="sb-metro-stack">
      <div className="sb-metro-actions">
        <Button onClick={() => setNarrow((value) => !value)}>{narrow ? "Widen columns" : "Narrow columns"}</Button>
      </div>
      <Chain widths={narrow ? ["12rem", "9rem", "14rem"] : ["20rem", "14rem", "24rem"]} />
    </div>
  );
}

/** Resizing any region re-flows the whole chain at the new line breaks. */
export const ResizeReflow: Story = {
  render: () => <Resizable />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expectFlow(canvasElement, 2);
    const before = spokenText(contentOf(boxAt(canvasElement, 0))).length;
    await userEvent.click(canvas.getByRole("button", { name: "Narrow columns" }));
    await waitFor(() => {
      const after = spokenText(contentOf(boxAt(canvasElement, 0))).length;
      expect(after).toBeLessThan(before);
    });
    await expectFlow(canvasElement, 3);
    await userEvent.click(canvas.getByRole("button", { name: "Widen columns" }));
    await waitFor(() => {
      const after = spokenText(contentOf(boxAt(canvasElement, 0))).length;
      expect(after).toBe(before);
    });
    await expectFlow(canvasElement, 2);
  },
};

const linkClicked = fn();

/** Links keep working in every region; the click runs the original handler. */
export const LinksInRegions: Story = {
  render: () => <Chain onLinkClick={linkClicked} />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    linkClicked.mockClear();
    await expectFlow(canvasElement, 2);
    const link = await canvas.findByRole("link", { name: "until somebody asked" });
    await userEvent.click(link);
    await expect(linkClicked).toHaveBeenCalledOnce();
    await expect(canvas.getAllByRole("link")).toHaveLength(1);
  },
};

/** Copying a selection that crosses regions copies one passage, without a break where the boxes meet. */
export const CopyAcrossRegions: Story = {
  render: () => <Chain />,
  play: async ({ canvasElement }) => {
    await expectFlow(canvasElement, 2);
    const first = contentOf(boxAt(canvasElement, 0));
    const second = contentOf(boxAt(canvasElement, 1));
    const range = document.createRange();
    range.selectNodeContents(first);
    range.setEnd(second, second.childNodes.length);
    const selection = document.getSelection();
    if (!selection) throw new TypeError("Missing selection");
    selection.removeAllRanges();
    selection.addRange(range);
    const data = new DataTransfer();
    const event = new ClipboardEvent("copy", { clipboardData: data, bubbles: true, cancelable: true });
    first.dispatchEvent(event);
    await expect(event.defaultPrevented).toBe(true);
    // The copied passage is the article prefix shown in the two boxes, paragraph by paragraph, with no break
    // inside the paragraph that the boxes split.
    let remaining = spokenText(first).length + spokenText(second).length;
    const expected: string[] = [];
    for (const paragraph of articleParagraphs) {
      if (remaining <= 0) break;
      expected.push(paragraph.slice(0, remaining).trim());
      remaining -= paragraph.length;
    }
    await expect(
      data
        .getData("text/plain")
        .split(/\n+/u)
        .map((line) => line.trim())
        .filter(Boolean),
    ).toEqual(expected);
    await expect(data.getData("text/html")).toContain("<strong>");
    selection.removeAllRanges();
  },
};

function AutoColumns(): ReactElement {
  const [count, setCount] = useState(1);
  const [refs] = useState(() => Array.from({ length: 12 }, () => createRef<HTMLDivElement>()));
  const regions: RefObject<HTMLDivElement | null>[] = refs.slice(0, count);
  const column: CSSProperties = { inlineSize: "16rem", blockSize: "12rem", flex: "none" };
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users can pan the columns
    <section style={pan} tabIndex={0} aria-label="Article">
      <RichText regions={regions} style={column}>
        <Article />
      </RichText>
      {regions.map((ref, index) => (
        <RichTextOverflow
          key={String(index)}
          ref={ref}
          style={column}
          onOverflowChange={(overflowing) => {
            // Add a column whenever the last one still overflows (a reading view that grows with the story).
            if (overflowing && index === count - 1) setCount((value) => Math.min(12, value + 1));
          }}
        />
      ))}
    </section>
  );
}

/** Columns are added until the story fits: `onOverflowChange` drives a reading view of any length. */
export const AutomaticColumns: Story = {
  render: () => <AutoColumns />,
  play: async ({ canvasElement }) => {
    await waitFor(() => {
      const last = boxes(canvasElement).at(-1);
      expect(boxes(canvasElement).length).toBeGreaterThan(2);
      expect(last).not.toHaveAttribute("data-overflowing");
    });
    await expectFlow(canvasElement, boxes(canvasElement).length);
  },
};

const arabic = [
  "عندما أعادت هيئة النقل رسم خرائطها توقفت عن التفكير في الصفحات. أصبح كل خط شريطاً واحداً متصلاً تحركه بإصبعك، والمحطات مصفوفة كعناوين الصحف.",
  "لاحظ الركاب أولاً أن لا شيء مخفي خلف قائمة. القطار التالي والرصيف ووقت المشي كلها ظاهرة بخط كبير خفيف، ولون التمييز محجوز لما يحتاج الانتباه الآن.",
  "والقراءة الطويلة تعمل بالطريقة نفسها: تنساب المقالة من عمود إلى الذي يليه، وكل عمود بحجم المساحة المتاحة له.",
];

function RightToLeft(): ReactElement {
  const second = useRef<HTMLDivElement>(null);
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users can pan the columns
    <section dir="rtl" lang="ar" style={pan} tabIndex={0} aria-label="مقالة">
      <RichText regions={[second]} style={{ inlineSize: "16rem", blockSize: "11rem", flex: "none" }}>
        {arabic.map((text) => (
          <p key={text.slice(0, 12)}>{text}</p>
        ))}
      </RichText>
      <RichTextOverflow ref={second} style={{ inlineSize: "20rem", blockSize: "24rem", flex: "none" }} />
    </section>
  );
}

/** Right-to-left text flows from the start (right) column to the next one on its left. */
export const RightToLeftFlow: Story = {
  render: () => <RightToLeft />,
  play: async ({ canvasElement }) => {
    const first = boxAt(canvasElement, 0);
    const second = boxAt(canvasElement, 1);
    await waitFor(() => {
      expect(spokenText(second).length).toBeGreaterThan(0);
      expect(spokenText(first) + spokenText(second)).toBe(arabic.join(""));
    });
    await expect(second.getBoundingClientRect().right).toBeLessThan(first.getBoundingClientRect().left + 1);
    await expect(getComputedStyle(contentOf(second)).direction).toBe("rtl");
  },
};

function ChangingLanguage(): ReactElement {
  const second = useRef<HTMLDivElement>(null);
  const [arabicLayout, setArabicLayout] = useState(false);
  return (
    <div className="sb-metro-stack">
      <div className="sb-metro-actions">
        <Button onClick={() => setArabicLayout((value) => !value)}>
          {arabicLayout ? "Restore inherited language" : "Use Arabic layout"}
        </Button>
      </div>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users can pan the columns */}
      <section style={pan} tabIndex={0} lang="en" aria-label="Article">
        <RichText
          regions={[second]}
          dir={arabicLayout ? "rtl" : "ltr"}
          lang={arabicLayout ? "ar" : undefined}
          {...(arabicLayout ? { textIndent: 20 } : {})}
          style={{ inlineSize: "16rem", blockSize: "10rem", flex: "none" }}
        >
          {arabic.map((text) => (
            <p key={text.slice(0, 12)}>{text}</p>
          ))}
        </RichText>
        <RichTextOverflow ref={second} style={{ inlineSize: "22rem", blockSize: "18rem", flex: "none" }} />
      </section>
    </div>
  );
}

/** Formatting follows the source's direction and language, even when the column sizes stay fixed. */
export const ChangingReadingDirection: Story = {
  render: () => <ChangingLanguage />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const chain = boxes(canvasElement);
    const first = chain.at(0);
    const second = chain.at(1);
    const continuation = second?.querySelector(".metro-rich-text-content");
    if (!first || !second || !continuation) throw new Error("Missing article or overflow content");
    await waitFor(() => expect(spokenText(continuation)).not.toBe(""));
    await expect(continuation).not.toHaveAttribute("lang");
    await expect(getComputedStyle(continuation).direction).toBe("ltr");
    await userEvent.click(canvas.getByRole("button", { name: "Use Arabic layout" }));
    await waitFor(() => expect(first).toHaveAttribute("lang", "ar"));
    await waitFor(() => expect(continuation).toHaveAttribute("lang", "ar"));
    await expect(getComputedStyle(continuation).direction).toBe("rtl");
    await expect(getComputedStyle(continuation).getPropertyValue("--metro-rich-text-indent")).toBe("20px");
    await expect(first).toHaveAttribute("aria-flowto", second.id);
    await userEvent.click(canvas.getByRole("button", { name: "Restore inherited language" }));
    await waitFor(() => expect(continuation).not.toHaveAttribute("lang"));
    await expect(getComputedStyle(continuation).direction).toBe("ltr");
    await expect(getComputedStyle(continuation).getPropertyValue("--metro-rich-text-indent")).toBe("");
    await expect(spokenText(first) + spokenText(continuation)).toBe(arabic.join(""));
  },
};

const overflowChanged = fn();
const trimmedChanged = fn();

function UpdatingColumn(): ReactElement {
  const second = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(3);
  const [renamed, setRenamed] = useState(false);
  return (
    <div className="sb-metro-stack">
      <div className="sb-metro-actions">
        <Button onClick={() => setRenamed(true)}>Rename column</Button>
        <Button onClick={() => setLimit(5)}>Increase line limit</Button>
        <Button onClick={() => setLimit(0)}>Remove line limit</Button>
      </div>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users can pan the columns */}
      <section style={pan} tabIndex={0} aria-label="Article">
        <RichText regions={[second]} maxLines={3} trimming="ellipsis" style={{ inlineSize: "16rem", flex: "none" }}>
          <Article />
        </RichText>
        <RichTextOverflow
          ref={second}
          id={renamed ? "renamed-column" : "article-column"}
          maxLines={limit}
          onOverflowChange={overflowChanged}
          onTrimmedChange={trimmedChanged}
          style={{ inlineSize: "16rem", flex: "none" }}
        />
      </section>
    </div>
  );
}

/** Renaming a ref-linked column keeps its reading-order link current. Updating its line limit reports the latest state. */
export const UpdatingRegion: Story = {
  render: () => <UpdatingColumn />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expectFlow(canvasElement, 2);
    const chain = boxes(canvasElement);
    const first = chain.at(0);
    const second = chain.at(1);
    const content = second?.querySelector(".metro-rich-text-content");
    if (!first || !second || !content) throw new Error("Missing article or overflow content");
    const ellipsis = (): Element | null => content.querySelector(".metro-rich-text-ellipsis");
    await expect(first).toHaveAttribute("aria-flowto", "article-column");
    await expect(second).toHaveAttribute("data-trimmed");
    await expect(ellipsis()).toBeVisible();
    overflowChanged.mockClear();
    trimmedChanged.mockClear();

    await userEvent.click(canvas.getByRole("button", { name: "Rename column" }));
    await waitFor(() => expect(first).toHaveAttribute("aria-flowto", "renamed-column"));
    const previousHeight = content.clientHeight;
    await userEvent.click(canvas.getByRole("button", { name: "Increase line limit" }));
    await waitFor(() => expect(content.clientHeight).toBeGreaterThan(previousHeight));
    await expect(second).toHaveAttribute("data-overflowing");
    await expect(second).toHaveAttribute("data-trimmed");
    await expect(overflowChanged).not.toHaveBeenCalled();
    await expect(trimmedChanged).not.toHaveBeenCalled();

    await userEvent.click(canvas.getByRole("button", { name: "Remove line limit" }));
    await expectFlow(canvasElement, 2);
    await expect(second).not.toHaveAttribute("data-overflowing");
    await expect(second).not.toHaveAttribute("data-trimmed");
    await expect(ellipsis()).toBeNull();
    await expect(overflowChanged.mock.calls).toEqual([[false]]);
    await expect(trimmedChanged.mock.calls).toEqual([[false]]);
  },
};

function Limited(): ReactElement {
  const second = useRef<HTMLDivElement>(null);
  const third = useRef<HTMLDivElement>(null);
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users can pan the columns
    <section style={pan} tabIndex={0} aria-label="Article">
      <RichText regions={[second, third]} maxLines={4} style={{ inlineSize: "16rem", flex: "none" }}>
        <Article />
      </RichText>
      <RichTextOverflow ref={second} maxLines={6} style={{ inlineSize: "16rem", flex: "none" }} />
      <RichTextOverflow ref={third} style={{ inlineSize: "16rem", flex: "none" }} />
    </section>
  );
}

/** A region with its own line limit: the rest continues in the next region. */
export const RegionWithMaxLines: Story = {
  render: () => <Limited />,
  play: async ({ canvasElement }) => {
    await expectFlow(canvasElement, 3);
    const first = contentOf(boxAt(canvasElement, 0));
    const second = contentOf(boxAt(canvasElement, 1));
    const paragraph = first.querySelector("p");
    if (!paragraph) throw new TypeError("Missing paragraph");
    const lineHeight = px(getComputedStyle(paragraph).lineHeight);
    await expect(Math.round(first.getBoundingClientRect().height / lineHeight)).toBe(4);
    await expect(Math.round(second.getBoundingClientRect().height / lineHeight)).toBe(6);
  },
};
