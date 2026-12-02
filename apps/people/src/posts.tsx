import { Button, Flyout, Icon, TextField } from "@nmnmcc/metro";
import type { PopoverTriggerProps } from "@nmnmcc/metro";
import { useId, useRef, useState } from "react";
import type { ReactElement } from "react";

import { NetworkMark, Portrait } from "./avatar.js";
import type { Comment, Post } from "./data.js";
import { photo, photoDescriptions } from "./data.js";
import { count, exactTime, isoTime, timeAgo } from "./format.js";
import { href } from "./router.js";
import { addComment, displayName, findContact, toggleLike, usePeople } from "./store.js";

function CommentRow({ comment }: { comment: Comment }): ReactElement {
  const author = findContact(usePeople(), comment.author);
  return (
    <li className="people-comment">
      {author && <Portrait contact={author} size={40} />}
      <span className="people-comment-text">
        <span className="people-comment-author">
          {comment.author === "me" ? "Me" : author ? displayName(author) : "Deleted contact"}
        </span>
        <span>{comment.text}</span>
        <time className="people-muted" dateTime={isoTime(comment.at)} title={exactTime(comment.at)}>
          {timeAgo(comment.at)}
        </time>
      </span>
    </li>
  );
}

function commentTrigger(postId: string, total: number): (props: PopoverTriggerProps) => ReactElement {
  return (props) => (
    <button
      {...props}
      type="button"
      className="people-reaction"
      aria-label={`Comment, ${count(total, "comment", "comments")}`}
      data-metro-focus={`post-${postId}-comment`}
    >
      <Icon name="comment" />
      <span aria-hidden="true">{total}</span>
    </button>
  );
}

function Reactions({ post }: { post: Post }): ReactElement {
  const people = usePeople();
  const [draft, setDraft] = useState("");
  const [posted, setPosted] = useState(false);
  const field = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const reactionCountId = useId();
  const liked = people.liked.includes(post.id);
  const total = post.likes + (liked ? 1 : 0);
  const comments = [...post.comments, ...(people.comments[post.id] ?? [])];
  const endorsement = post.network === "workline";
  const verb = endorsement ? "Endorse" : "Like";
  const summary = endorsement ? count(total, "endorsement", "endorsements") : count(total, "like", "likes");

  return (
    <div className="people-reactions">
      <div className="people-reaction-count">
        <button
          type="button"
          className="people-reaction"
          aria-pressed={liked}
          aria-label={verb}
          aria-describedby={reactionCountId}
          data-metro-focus={`post-${post.id}-reaction`}
          onClick={() => toggleLike(post.id)}
        >
          <Icon name="like" />
        </button>
        <span aria-hidden="true">{total}</span>
      </div>
      <span id={reactionCountId} hidden>
        {summary}
      </span>
      <Flyout
        className="people-comments-flyout"
        title={count(comments.length, "comment", "comments")}
        placement="bottom"
        trigger={commentTrigger(post.id, comments.length)}
      >
        <div className="people-comments">
          <p className="people-comments-likes">
            <button type="button" className="people-reaction" aria-pressed={liked} onClick={() => toggleLike(post.id)}>
              <Icon name="like" />
              {verb}
            </button>
            <span className="people-muted">{summary}</span>
          </p>
          {comments.length > 0 && (
            <ul className="people-comment-list">
              {comments.map((comment) => (
                <CommentRow key={comment.id} comment={comment} />
              ))}
            </ul>
          )}
          <form
            className="people-comment-form"
            onSubmit={(event) => {
              event.preventDefault();
              const text = draft.trim();
              if (!text) return;
              addComment(post.id, text);
              setDraft("");
              setPosted(true);
              field.current?.focus();
            }}
          >
            <TextField
              ref={field}
              label="Write a comment"
              multiline
              rows={2}
              value={draft}
              onValueChange={(value) => {
                setDraft(value);
                setPosted(false);
              }}
              maxLength={500}
            />
            <Button type="submit" variant="accent" disabled={!draft.trim()}>
              Comment
            </Button>
            <output className="people-visually-hidden">{posted ? "Comment posted." : ""}</output>
          </form>
        </div>
      </Flyout>
    </div>
  );
}

export function PostCard({ post, showAuthor = true }: { post: Post; showAuthor?: boolean }): ReactElement | null {
  const people = usePeople();
  const author = findContact(people, post.author);
  if (!author) return null;
  const name = displayName(author);
  return (
    <article className="people-post" data-people-post={post.id} data-metro-anchor={`post-${post.id}`}>
      <div className="people-post-body">
        {showAuthor && (
          <a
            className="people-post-name"
            href={post.author === "me" ? href.me : href.contact(author.id)}
            data-metro-focus={`post-${post.id}-author`}
          >
            <Portrait contact={author} size={60} className="people-post-portrait" />
            {name}
          </a>
        )}
        <p className="people-post-text">{post.text}</p>
        {post.photo && (
          <img
            className="people-post-photo"
            src={photo(post.photo)}
            alt={photoDescriptions[post.photo]}
            loading="lazy"
            decoding="async"
          />
        )}
        <p className="people-post-meta">
          <time dateTime={isoTime(post.at)} title={exactTime(post.at)}>
            {timeAgo(post.at)}
          </time>
          <span aria-hidden="true"> · </span>
          <span className="people-post-via">
            via <NetworkMark network={post.network} label />
          </span>
        </p>
        <Reactions post={post} />
      </div>
    </article>
  );
}
