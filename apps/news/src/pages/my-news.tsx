import {
  AppBarButton,
  Button,
  ContextMenu,
  Flyout,
  Hub,
  HubSection,
  Icon,
  MenuItem,
  RouterLink,
  TextField,
} from "@nmnmcc/metro";
import type { PopoverTriggerProps } from "@nmnmcc/metro";
import { useState } from "react";
import type { ReactElement } from "react";

import { articles, topicArticles } from "../content/articles.js";
import { topics } from "../content/catalog.js";
import { addMyTopic, moveMyTopic, removeMyTopic, useMyTopics, useReadingList } from "../state.js";
import type { MyTopic } from "../state.js";
import { NewsPage, PageBar, RefreshCommand, useWide } from "../ui/chrome.js";
import { Ready } from "../ui/ready.js";
import { Mosaic } from "../ui/story.js";

function TopicSection({ topic, index, count }: { topic: MyTopic; index: number; count: number }): ReactElement {
  const found = topicArticles(topic).slice(0, 7);
  return (
    <HubSection
      value={topic.id}
      header={topic.name}
      className="news-hub-section"
      headerLink={<RouterLink to="/topics/$topicId" params={{ topicId: topic.id }} />}
    >
      <ContextMenu
        label={`${topic.name} section`}
        className="news-section-menu"
        items={
          <>
            <MenuItem disabled={index === 0} onClick={() => moveMyTopic(topic.id, -1)}>
              Move earlier
            </MenuItem>
            <MenuItem disabled={index === count - 1} onClick={() => moveMyTopic(topic.id, 1)}>
              Move later
            </MenuItem>
            <MenuItem onClick={() => removeMyTopic(topic.id)}>Remove section</MenuItem>
          </>
        }
      >
        {found.length > 0 ? (
          <Mosaic articles={found} mediums={2} />
        ) : (
          <p className="news-empty news-empty--section">There are no new articles about {topic.name} right now.</p>
        )}
      </ContextMenu>
    </HubSection>
  );
}

function renderAddTrigger(props: PopoverTriggerProps): ReactElement {
  return (
    <button {...props} type="button" className="news-add-tile metro-press">
      <Icon name="add" />
      <span>Add a section</span>
    </button>
  );
}

interface AddSectionProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** The "Add a section" tile at the end of My News, and its flyout. */
function AddSection({ open, onOpenChange }: AddSectionProps): ReactElement {
  const mine = useMyTopics();
  const [text, setText] = useState("");
  const suggestions = topics.filter((topic) => !mine.some((item) => item.id === topic.id)).slice(0, 6);
  const add = (name: string): void => {
    if (addMyTopic(name)) {
      setText("");
      onOpenChange(false);
    }
  };
  return (
    <section className="metro-hub-section news-add-section" data-metro-anchor="add" aria-label="Add a section">
      <Flyout
        title="Add a section"
        placement="end"
        open={open}
        onOpenChange={onOpenChange}
        className="news-add-flyout"
        trigger={renderAddTrigger}
      >
        <form
          className="news-add-form"
          onSubmit={(event) => {
            event.preventDefault();
            add(text);
          }}
        >
          <TextField
            label="Topic"
            placeholder="Enter a topic, like climate"
            value={text}
            maxLength={60}
            onValueChange={setText}
          />
          <Button type="submit" variant="accent" disabled={!text.trim()}>
            Add
          </Button>
        </form>
        {suggestions.length > 0 && (
          <div className="news-add-suggestions">
            <h3>Suggestions</h3>
            <ul>
              {suggestions.map((topic) => (
                <li key={topic.id}>
                  <button type="button" className="news-add-suggestion metro-target" onClick={() => add(topic.name)}>
                    {topic.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Flyout>
    </section>
  );
}

/** My News: a section for each topic the user follows, plus the reading list. */
export function MyNewsPage(): ReactElement {
  const wide = useWide();
  const mine = useMyTopics();
  const saved = useReadingList();
  const [adding, setAdding] = useState(false);
  const reading = saved.map((id) => articles.find((article) => article.id === id)).filter((article) => !!article);
  return (
    <NewsPage title="My News" root axis="responsive" className="news-my-news">
      <Ready>
        <Hub label="My News" orientation={wide ? "horizontal" : "vertical"} className="news-pan news-hub">
          {reading.length > 0 && (
            <HubSection value="reading-list" header="Reading list" className="news-hub-section">
              <Mosaic articles={reading} mediums={2} />
            </HubSection>
          )}
          {mine.map((topic, index) => (
            <TopicSection key={topic.id} topic={topic} index={index} count={mine.length} />
          ))}
          <AddSection open={adding} onOpenChange={setAdding} />
        </Hub>
        {mine.length === 0 && (
          <p className="news-empty news-empty--floating">
            Add sections for the topics you care about, and they’ll appear here every day.
          </p>
        )}
      </Ready>
      <PageBar
        create={
          <AppBarButton
            icon="add"
            label="Add a section"
            onClick={() => {
              document.querySelector(".news-add-tile")?.scrollIntoView({ block: "nearest", inline: "nearest" });
              setAdding(true);
            }}
          />
        }
      >
        <RefreshCommand />
      </PageBar>
    </NewsPage>
  );
}
