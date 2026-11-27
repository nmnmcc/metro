import { Button, Notice, Select, TextField, ToggleButton } from "@nmnmcc/metro-controls";
import { Icon } from "@nmnmcc/metro-core";
import { animateCollectionChange } from "@nmnmcc/metro-motion";
import { Hub, HubSection, Page } from "@nmnmcc/metro-navigation";
import { Frame, RouterLink, metroRouterDefaults, useBackAction } from "@nmnmcc/metro-router";
import { createHashHistory, createRootRoute, createRoute, createRouter, useNavigate } from "@tanstack/react-router";
import type { AnyRouter } from "@tanstack/react-router";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, ReactNode, SubmitEvent } from "react";
import { communities, forumStorageKey, readForum, writeForum } from "./forum-data.js";
import type { Community, ForumState, Thread, Vote } from "./forum-data.js";
import { usePostDraft, useReplyDraft } from "./forum-drafts.js";

type Order = "newest" | "top";

interface FeedSearch {
  q?: string;
  sort?: Order;
}

interface Forum {
  state: ForumState;
  vote: (threadId: string, direction: Vote) => void;
  publish: (communityId: string, title: string, body: string) => string;
  reply: (threadId: string, body: string) => void;
}

const ForumContext = createContext<Forum | null>(null);
const dates = new Intl.DateTimeFormat("en", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
const sortOptions = [
  { value: "newest", label: "Newest" },
  { value: "top", label: "Top scored" },
] as const;
const communityOptions = communities.map(({ id, name }) => ({ value: id, label: name }));

function randomId(): string {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) => value.toString(36)).join("-");
}

function useForum(): Forum {
  const forum = useContext(ForumContext);
  if (!forum) throw new Error("Commons views require the forum store.");
  return forum;
}

function ForumRoot(): ReactElement {
  const [state, setState] = useState(readForum);
  const latest = useRef(state);

  useEffect(() => {
    function sync(event: StorageEvent): void {
      if (!latest.current.storageAvailable || event.storageArea !== localStorage) return;
      if (event.key !== null && event.key !== forumStorageKey) return;
      const stored = readForum();
      if (!stored.storageAvailable) return;
      latest.current = stored;
      setState(stored);
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const forum = useMemo((): Forum => {
    function commit(update: (current: ForumState) => ForumState): void {
      const stored = latest.current.storageAvailable ? readForum() : latest.current;
      const next = update(stored.storageAvailable ? stored : latest.current);
      const updated = { ...next, storageAvailable: writeForum(next) };
      latest.current = updated;
      setState(updated);
    }

    function vote(threadId: string, direction: Vote): void {
      commit((current) => {
        const votes = { ...current.votes };
        if (votes[threadId] === direction) delete votes[threadId];
        else votes[threadId] = direction;
        return { ...current, votes };
      });
    }

    function publish(communityId: string, title: string, body: string): string {
      const thread: Thread = {
        id: randomId(),
        communityId,
        title,
        body,
        author: "You",
        createdAt: new Date().toISOString(),
        score: 0,
        comments: [],
      };
      commit((current) => ({ ...current, threads: [thread, ...current.threads] }));
      return thread.id;
    }

    function reply(threadId: string, body: string): void {
      const comment = { id: randomId(), author: "You", body, createdAt: new Date().toISOString() };
      commit((current) => ({
        ...current,
        threads: current.threads.map((thread) =>
          thread.id === threadId ? { ...thread, comments: [...thread.comments, comment] } : thread,
        ),
      }));
    }

    return { state, vote, publish, reply };
  }, [state]);

  return (
    <ForumContext.Provider value={forum}>
      <Frame />
    </ForumContext.Provider>
  );
}

function ForumPage({
  title,
  children,
  hub = false,
  newPost,
}: {
  title: string;
  children: ReactNode;
  hub?: boolean;
  newPost?: { community?: string };
}): ReactElement {
  const { state } = useForum();
  const back = useBackAction();
  useEffect(() => {
    document.title = title === "Commons" ? title : `${title} · Commons`;
  }, [title]);

  return (
    <Page
      title={title}
      appTitle={title === "Commons" ? undefined : "Commons"}
      back={back}
      utilities={
        <nav aria-label="Forum" className="forum-header-actions">
          {hub ? (
            <RouterLink to="/" className="metro-press" data-metro-focus="all-threads">
              All threads
            </RouterLink>
          ) : (
            <RouterLink to="/communities" className="metro-press" data-metro-focus="browse-communities">
              Communities
            </RouterLink>
          )}
          {newPost && (
            <RouterLink to="/new" search={newPost} className="forum-primary metro-press" data-metro-focus="new-post">
              <Icon name="add" /> New post
            </RouterLink>
          )}
        </nav>
      }
      axis={hub ? "responsive" : "vertical"}
      animate={false}
      className={hub ? "forum-page forum-page--hub" : "forum-page"}
    >
      {!state.storageAvailable && (
        <Notice kind="warning" className="forum-warning">
          Browser storage is unavailable. Keep this tab open to keep your latest changes.
        </Notice>
      )}
      {children}
    </Page>
  );
}

function DateLabel({ time }: { time: string }): ReactElement {
  return <time dateTime={time}>{dates.format(new Date(time))}</time>;
}

function CommunityRail({ currentId }: { currentId: string | undefined }): ReactElement {
  return (
    <nav aria-labelledby="forum-communities" className="forum-sidebar">
      <h2 id="forum-communities" className="metro-type--title">
        Communities
      </h2>
      <ul className="forum-community-list">
        <li>
          <RouterLink
            to="/"
            aria-current={currentId === undefined ? "page" : undefined}
            className="forum-community metro-press"
            data-metro-focus="commons-all"
          >
            <span className="forum-mark" aria-hidden="true">
              <Icon name="grid" />
            </span>
            All threads
          </RouterLink>
        </li>
        {communities.map((community) => (
          <li key={community.id}>
            <RouterLink
              to="/community/$communityId"
              params={{ communityId: community.id }}
              aria-current={currentId === community.id ? "page" : undefined}
              className="forum-community metro-press"
              data-metro-focus={`community-${community.id}`}
            >
              <span className="forum-mark" aria-hidden="true">
                {community.name.at(0)}
              </span>
              {community.name}
            </RouterLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ThreadMeta({ thread, showCommunity = true }: { thread: Thread; showCommunity?: boolean }): ReactElement {
  const community = communities.find(({ id }) => id === thread.communityId);
  return (
    <div className="forum-meta metro-type--caption">
      {showCommunity && community && <span className="forum-community-name">{community.name}</span>}
      <span>{thread.author}</span>
      <DateLabel time={thread.createdAt} />
    </div>
  );
}

function CommentCount({ count }: { count: number }): ReactElement {
  return (
    <span className="forum-comment-count metro-type--caption">
      <Icon name="comment" />
      {count === 1 ? "1 comment" : `${count} comments`}
    </span>
  );
}

function Votes({ thread }: { thread: Thread }): ReactElement {
  const { state, vote } = useForum();
  const chosen = state.votes[thread.id];
  return (
    <fieldset className="forum-votes">
      <legend className="metro-visually-hidden">Votes</legend>
      <ToggleButton
        className="forum-vote"
        aria-label="Upvote"
        title="Upvote"
        pressed={chosen === 1}
        onPressedChange={() => vote(thread.id, 1)}
      >
        <Icon name="up" />
      </ToggleButton>
      <output aria-label="Score" className="forum-score">
        {thread.score + (chosen ?? 0)}
      </output>
      <ToggleButton
        className="forum-vote"
        aria-label="Downvote"
        title="Downvote"
        pressed={chosen === -1}
        onPressedChange={() => vote(thread.id, -1)}
      >
        <Icon name="down" />
      </ToggleButton>
    </fieldset>
  );
}

function ThreadPreview({ thread, showCommunity = true }: { thread: Thread; showCommunity?: boolean }): ReactElement {
  return (
    <>
      <ThreadMeta thread={thread} showCommunity={showCommunity} />
      <h3 className="forum-thread-title metro-type--subtitle">
        <RouterLink
          to="/thread/$threadId"
          params={{ threadId: thread.id }}
          data-metro-focus={`thread-${thread.id}`}
          continuum
        >
          <span data-metro-continuum="">{thread.title}</span>
        </RouterLink>
      </h3>
      <p className="forum-excerpt">{thread.body}</p>
    </>
  );
}

function ThreadCard({ thread, showCommunity }: { thread: Thread; showCommunity: boolean }): ReactElement {
  return (
    <article className="forum-thread" aria-label={thread.title} data-metro-anchor={thread.id}>
      <div className="forum-thread-main">
        <ThreadPreview thread={thread} showCommunity={showCommunity} />
      </div>
      <div className="forum-thread-actions">
        <Votes thread={thread} />
        <RouterLink
          to="/thread/$threadId"
          params={{ threadId: thread.id }}
          hash="comments"
          className="forum-comment-link"
          data-metro-focus={`comments-${thread.id}`}
        >
          <CommentCount count={thread.comments.length} />
        </RouterLink>
      </div>
    </article>
  );
}

function byNewest(a: Thread, b: Thread): number {
  return Date.parse(b.createdAt) - Date.parse(a.createdAt);
}

function CommunitiesHub(): ReactElement {
  const { state } = useForum();
  return (
    <ForumPage title="Communities" hub newPost={{}}>
      <Hub label="Community previews" className="forum-hub">
        {communities.map((community) => {
          const threads = state.threads.filter(({ communityId }) => communityId === community.id).toSorted(byNewest);
          const preview = threads[0];
          return (
            <HubSection
              key={community.id}
              value={community.id}
              header={community.name}
              headerLink={
                <RouterLink
                  to="/community/$communityId"
                  params={{ communityId: community.id }}
                  data-metro-focus={`hub-${community.id}`}
                />
              }
              className="forum-hub-section"
            >
              <p className="forum-hub-description">{community.description}</p>
              {preview ? (
                <article className="forum-hub-preview" data-metro-anchor={preview.id} aria-label={preview.title}>
                  <ThreadPreview thread={preview} showCommunity={false} />
                  <CommentCount count={preview.comments.length} />
                </article>
              ) : (
                <p className="forum-empty">No threads yet.</p>
              )}
              {threads.length > 1 && (
                <RouterLink
                  to="/community/$communityId"
                  params={{ communityId: community.id }}
                  data-metro-focus={`hub-all-${community.id}`}
                >
                  View all {threads.length} threads <span className="metro-visually-hidden">in {community.name}</span>
                </RouterLink>
              )}
            </HubSection>
          );
        })}
      </Hub>
    </ForumPage>
  );
}

function Feed({
  community,
  query,
  order,
  setQuery,
  setOrder,
}: {
  community?: Community | undefined;
  query: string;
  order: Order;
  setQuery: (value: string) => void;
  setOrder: (value: Order) => void;
}): ReactElement {
  const { state } = useForum();
  const term = query.trim().toLocaleLowerCase("en");
  const visible = state.threads.filter((thread) => {
    const belongs = !community || thread.communityId === community.id;
    const text = `${thread.title} ${thread.body} ${thread.author}`.toLocaleLowerCase("en");
    return belongs && text.includes(term);
  });
  const points = (thread: Thread): number => thread.score + (state.votes[thread.id] ?? 0);
  visible.sort((a, b) => {
    const byScore = order === "top" ? points(b) - points(a) : 0;
    return byScore || byNewest(a, b);
  });

  return (
    <ForumPage title={community?.name ?? "Commons"} newPost={community ? { community: community.id } : {}}>
      <div className="forum-layout">
        <section className="forum-feed" aria-labelledby="forum-feed-heading">
          <div className="forum-feed-heading">
            <h2 id="forum-feed-heading" className="metro-type--title">
              {community ? "Discussions" : "All threads"}
            </h2>
            {community && <p>{community.description}</p>}
          </div>
          <div className="forum-feed-controls">
            <TextField
              label="Search threads"
              type="search"
              value={query}
              onValueChange={setQuery}
              maxLength={160}
              clearButtonLabel="Clear search"
              data-metro-focus="forum-search"
            />
            <Select
              id="forum-sort"
              label="Sort by"
              value={order}
              options={sortOptions}
              onValueChange={(value) => setOrder(value === "top" ? "top" : "newest")}
            />
          </div>
          <output className="forum-result-count metro-type--caption">
            {visible.length === 1 ? "1 thread" : `${visible.length} threads`}
          </output>
          {visible.length > 0 ? (
            <ul className="forum-thread-list">
              {visible.map((thread) => (
                <li key={thread.id}>
                  <ThreadCard thread={thread} showCommunity={!community} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="forum-empty">{term ? "No matching threads." : "No threads in this community yet."}</p>
          )}
        </section>
        <CommunityRail currentId={community?.id} />
      </div>
    </ForumPage>
  );
}

function ThreadPage(): ReactElement {
  const { threadId } = threadRoute.useParams();
  const { state, reply } = useForum();
  const [draft, saveDraft, clearDraft] = useReplyDraft(threadId);
  const [attempted, setAttempted] = useState(false);
  const [posted, setPosted] = useState(0);
  const input = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const comments = useRef<HTMLUListElement>(null);
  const thread = state.threads.find(({ id }) => id === threadId);
  const community = thread && communities.find(({ id }) => id === thread.communityId);
  if (!thread || !community) return <MissingPage />;

  function sendReply(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const body = draft.trim();
    if (!body) {
      setAttempted(true);
      input.current?.focus();
      return;
    }
    animateCollectionChange(comments.current, () => reply(threadId, body));
    clearDraft();
    setAttempted(false);
    setPosted((count) => count + 1);
    input.current?.focus();
  }

  return (
    <ForumPage title={thread.title}>
      <div className="forum-detail">
        <RouterLink to="/community/$communityId" params={{ communityId: community.id }} className="forum-back-link">
          {community.name} discussions
        </RouterLink>
        <article aria-label={thread.title} className="forum-detail-post">
          <ThreadMeta thread={thread} showCommunity={false} />
          <p className="forum-full-text">{thread.body}</p>
          <Votes thread={thread} />
        </article>
        <section className="forum-replies" aria-labelledby="comments">
          <h2 id="comments" tabIndex={-1} className="metro-type--title">
            Comments
          </h2>
          <form className="forum-form" noValidate onSubmit={sendReply}>
            <TextField
              ref={input}
              label="Comment"
              multiline
              required
              value={draft}
              maxLength={2000}
              onValueChange={saveDraft}
              error={attempted && !draft.trim() ? "Enter a comment." : undefined}
            />
            <div className="forum-form-actions">
              <Button type="submit" variant="accent">
                Post comment
              </Button>
            </div>
          </form>
          <output className="metro-visually-hidden">{posted > 0 && <span key={posted}>Comment posted.</span>}</output>
          {thread.comments.length === 0 && <p className="forum-empty">No comments yet.</p>}
          <ul ref={comments} className="forum-reply-list" aria-label="Comments" hidden={thread.comments.length === 0}>
            {thread.comments.map((comment) => (
              <li key={comment.id} data-metro-motion-item={comment.id}>
                <div className="forum-meta metro-type--caption">
                  <span>{comment.author}</span>
                  <DateLabel time={comment.createdAt} />
                </div>
                <p className="forum-full-text">{comment.body}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </ForumPage>
  );
}

function NewPost(): ReactElement {
  const { community } = newPostRoute.useSearch();
  return <PostComposer key={community ?? ""} community={community} />;
}

function PostComposer({ community }: { community: string | undefined }): ReactElement {
  const { publish } = useForum();
  const navigate = useNavigate({ from: "/new" });
  const back = useBackAction();
  const [draft, saveDraft, clearDraft] = usePostDraft(community ?? "");
  const { communityId, title, body } = draft;
  const [attempted, setAttempted] = useState(false);
  const communityField = useRef<HTMLDivElement>(null);
  const titleInput = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const bodyInput = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const communityInvalid = attempted && !communityId;

  function post(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedBody = body.trim();
    if (!communityId || !trimmedTitle || !trimmedBody) {
      setAttempted(true);
      if (!communityId) {
        communityField.current?.querySelector<HTMLElement>('[role="combobox"]')?.focus();
        return;
      }
      (trimmedTitle ? bodyInput : titleInput).current?.focus();
      return;
    }
    const threadId = publish(communityId, trimmedTitle, trimmedBody);
    clearDraft();
    void navigate({ to: "/thread/$threadId", params: { threadId }, replace: true });
  }

  return (
    <ForumPage title="New post">
      <div className="forum-detail">
        <form className="forum-form" noValidate onSubmit={post}>
          <div>
            <Select
              ref={communityField}
              id="forum-post-community"
              label="Community"
              required
              value={communityId || null}
              placeholder="Choose a community"
              options={communityOptions}
              onValueChange={(value) => saveDraft({ ...draft, communityId: value ?? "" })}
              invalid={communityInvalid}
              aria-describedby={communityInvalid ? "forum-community-error" : undefined}
            />
            {communityInvalid && (
              <p id="forum-community-error" className="forum-field-error metro-type--caption">
                Choose a community.
              </p>
            )}
          </div>
          <TextField
            ref={titleInput}
            label="Title"
            required
            value={title}
            onValueChange={(value) => saveDraft({ ...draft, title: value })}
            maxLength={140}
            error={attempted && !title.trim() ? "Enter a title." : undefined}
          />
          <TextField
            ref={bodyInput}
            label="Post"
            multiline
            required
            value={body}
            onValueChange={(value) => saveDraft({ ...draft, body: value })}
            maxLength={5000}
            rows={7}
            error={attempted && !body.trim() ? "Enter a post." : undefined}
          />
          <div className="forum-form-actions">
            <Button type="submit" variant="accent">
              Publish post
            </Button>
            {back ? (
              <Button onClick={back.onBack}>Cancel</Button>
            ) : community ? (
              <RouterLink to="/community/$communityId" params={{ communityId: community }}>
                Cancel
              </RouterLink>
            ) : (
              <RouterLink to="/">Cancel</RouterLink>
            )}
          </div>
        </form>
      </div>
    </ForumPage>
  );
}

function MissingPage({ community = false }: { community?: boolean } = {}): ReactElement {
  return (
    <ForumPage title={community ? "Community not found" : "Thread not found"}>
      <div className="forum-detail">
        <p>
          {community ? "This community is unavailable." : "The requested discussion is unavailable in this browser."}
        </p>
        <RouterLink to="/" className="forum-back-link">
          Back to threads
        </RouterLink>
      </div>
    </ForumPage>
  );
}

function validateFeedSearch(search: Record<string, unknown>): FeedSearch {
  const q = typeof search["q"] === "string" ? search["q"].slice(0, 160) : "";
  return { q, sort: search["sort"] === "top" ? "top" : "newest" };
}

function AllThreads(): ReactElement {
  const search = feedRoute.useSearch();
  const navigate = useNavigate({ from: "/" });
  return (
    <Feed
      query={search.q ?? ""}
      order={search.sort ?? "newest"}
      setQuery={(q) => {
        void navigate({ search: { ...search, q }, replace: true });
      }}
      setOrder={(sort) => {
        void navigate({ search: { ...search, sort }, replace: true });
      }}
    />
  );
}

function CommunityFeed(): ReactElement {
  const { communityId } = communityRoute.useParams();
  const search = communityRoute.useSearch();
  const navigate = useNavigate({ from: "/community/$communityId" });
  const community = communities.find(({ id }) => id === communityId);
  if (!community) return <MissingPage community />;
  return (
    <Feed
      community={community}
      query={search.q ?? ""}
      order={search.sort ?? "newest"}
      setQuery={(q) => {
        void navigate({ search: { ...search, q }, replace: true });
      }}
      setOrder={(sort) => {
        void navigate({ search: { ...search, sort }, replace: true });
      }}
    />
  );
}

function RootMissingPage(): ReactElement {
  return <MissingPage />;
}

const rootRoute = createRootRoute({ component: ForumRoot, notFoundComponent: RootMissingPage });
const feedRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: AllThreads,
  validateSearch: validateFeedSearch,
});
const hubRoute = createRoute({ getParentRoute: () => rootRoute, path: "/communities", component: CommunitiesHub });
const communityRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/community/$communityId",
  component: CommunityFeed,
  validateSearch: validateFeedSearch,
});
const threadRoute = createRoute({ getParentRoute: () => rootRoute, path: "/thread/$threadId", component: ThreadPage });
const newPostRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/new",
  component: NewPost,
  validateSearch: (search: Record<string, unknown>): { community?: string } => {
    const community = communities.find(({ id }) => id === search["community"]);
    return community ? { community: community.id } : {};
  },
});

const forumRouter = createRouter({
  ...metroRouterDefaults,
  history: createHashHistory(),
  routeTree: rootRoute.addChildren([feedRoute, hubRoute, communityRoute, threadRoute, newPostRoute]),
});

export const router: AnyRouter = forumRouter;

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof forumRouter;
  }
}
