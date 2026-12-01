import { Button, Flyout, Icon, TextField } from "@nmnmcc/metro";
import type { PopoverTriggerProps } from "@nmnmcc/metro";
import { useState } from "react";
import type { ReactElement } from "react";

import { NetworkMark, Portrait } from "./avatar.js";
import type { Comment, Post } from "./data.js";
import { photo } from "./data.js";
import { count, exactTime, isoTime, timeAgo } from "./format.js";
import { href } from "./router.js";
import { addComment, displayName, findContact, toggleLike, usePeople } from "./store.js";

function CommentRow({ comment }: { comment: Comment }): ReactElement | null {
  const people = usePeople();
  const author = findContact(people, comment.author);
  if (!author) return null;
  return (
    <li className="people-comment">
      <Portrait contact={author} size={40} />
      <span className="people-comment-text">
        <span className="people-comment-author">{comment.author === "me" ? "Me" : displayName(author)}</span>
        <span>{comment.text}</span>
        <time className="people-muted" dateTime={isoTime(comment.at)} title={exactTime(comment.at)}>
          {timeAgo(comment.at)}
        </time>
      </span>
    </li>
  );
}

function commentTrigger(total: number): (props: PopoverTriggerProps) => ReactElement {
  return (props) => (
    <button
      {...props}
      type="button"
      className="people-reaction"
      aria-label={`Comment, ${count(total, "comment", "comments")}`}
    >
      <Icon name="comment" />
      <span aria-hidden="true">{total}</span>
    </button>
  );
}

function Reactions({ post }: { post: Post }): ReactElement {
  const people = usePeople();
  const [draft, setDraft] = useState("");
  const liked = people.liked.includes(post.id);
  const likes = post.likes + (liked ? 1 : 0);
  const comments = [...post.comments, ...(people.comments[post.id] ?? [])];
  const verb = post.network === "workline" ? "Endorse" : "Like";

  return (
    <div className="people-reactions">
      <button
        type="button"
        className="people-reaction"
        aria-pressed={liked}
        aria-label={`${liked ? `Un${verb.toLowerCase()}` : verb}, ${count(likes, "like", "likes")}`}
        onClick={() => toggleLike(post.id)}
      >
        <Icon name="like" />
        <span aria-hidden="true">{likes}</span>
      </button>
      <Flyout
        className="people-comments-flyout"
        title={count(comments.length, "comment", "comments")}
        placement="bottom"
        trigger={commentTrigger(comments.length)}
      >
        <div className="people-comments">
          <p className="people-comments-likes">
            <button
              type="button"
              className="people-text-button"
              aria-pressed={liked}
              onClick={() => toggleLike(post.id)}
            >
              {liked ? `Un${verb.toLowerCase()}` : verb}
            </button>
            <span className="people-muted">
              {liked
                ? likes === 1
                  ? "You like this."
                  : `You and ${count(likes - 1, "other person", "other people")} like this.`
                : `${count(likes, "person likes", "people like")} this.`}
            </span>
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
              if (!draft.trim()) return;
              addComment(post.id, draft.trim());
              setDraft("");
            }}
          >
            <TextField
              label="Write a comment"
              multiline
              rows={2}
              value={draft}
              onValueChange={setDraft}
              maxLength={500}
            />
            <Button type="submit" variant="accent" disabled={!draft.trim()}>
              Comment
            </Button>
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
  const name = post.author === "me" ? displayName(people.me) : displayName(author);
  return (
    <article className="people-post" data-people-post={post.id} aria-label={`${name}: ${post.text}`}>
      {showAuthor && (
        <a
          className="people-post-author"
          href={post.author === "me" ? href.me : href.contact(author.id)}
          tabIndex={-1}
          aria-hidden="true"
        >
          <Portrait contact={author} size={60} />
        </a>
      )}
      <div className="people-post-body">
        {showAuthor && (
          <a className="people-post-name" href={post.author === "me" ? href.me : href.contact(author.id)}>
            {name}
          </a>
        )}
        <p className="people-post-text">{post.text}</p>
        {post.photo && (
          <img className="people-post-photo" src={photo(post.photo)} alt="" loading="lazy" decoding="async" />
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
