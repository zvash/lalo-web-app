import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { COMMAND_PRIORITY_EDITOR } from 'lexical';
import { useEffect, useRef, useState, type RefObject, type SubmitEvent } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { toSafeHref } from '@/shared/content';
import { Dialog, TextField } from '@/shared/ui';
import { $currentCodeBlock } from '../editor/code-block';
import { OPEN_LINK_DIALOG_COMMAND } from '../editor/composer-extension';
import { $applyLink, $readLinkTarget, $removeLink, type LinkTarget } from '../editor/link-edit';

/** Ctrl/Cmd+K or the toolbar: add, change or remove a link. The caret of the editor waits in `target`. */
export function LinkDialog() {
  const [editor] = useLexicalComposerContext();
  const { t } = useTranslation();
  const [target, setTarget] = useState<LinkTarget | null>(null);
  const address = useRef<HTMLInputElement>(null);

  useEffect(
    () =>
      editor.registerCommand(
        OPEN_LINK_DIALOG_COMMAND,
        () => {
          if ($currentCodeBlock() === null) setTarget($readLinkTarget());
          return true;
        },
        COMMAND_PRIORITY_EDITOR,
      ),
    [editor],
  );

  const finish = (change?: () => void) => {
    // flushSync: the dialog closes now, not after this handler. Closing gives the focus back to the text; only then
    // may the text change, or the browser's caret would win over the saved one.
    flushSync(() => {
      setTarget(null);
    });
    if (change !== undefined) editor.update(change);
    editor.focus();
  };
  return (
    <Dialog
      open={target !== null}
      onClose={() => {
        finish();
      }}
      title={target?.href ? t('composer.link.editTitle') : t('composer.link.addTitle')}
      initialFocus={address}
    >
      {target !== null && (
        <LinkForm
          target={target}
          addressRef={address}
          onCancel={() => {
            finish();
          }}
          onRemove={() => {
            finish(() => {
              $removeLink(target);
            });
          }}
          onSave={(text, href) => {
            finish(() => {
              $applyLink(target, text, href);
            });
          }}
        />
      )}
    </Dialog>
  );
}

function LinkForm(props: {
  readonly target: LinkTarget;
  readonly addressRef: RefObject<HTMLInputElement | null>;
  readonly onSave: (text: string, href: string) => void;
  readonly onRemove: () => void;
  readonly onCancel: () => void;
}) {
  const { t } = useTranslation();
  const { target, addressRef } = props;
  const [text, setText] = useState(target.text);
  const [address, setAddress] = useState(target.href);
  const [invalid, setInvalid] = useState(false);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const href = toSafeHref(address);
    setInvalid(href === null);
    if (href === null) addressRef.current?.focus();
    else props.onSave(text, href);
  }
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TextField
        ref={addressRef}
        label={t('composer.link.address')}
        dir="ltr"
        inputMode="url"
        autoComplete="off"
        value={address}
        error={invalid ? t('composer.link.invalid') : undefined}
        onChange={(event) => {
          setAddress(event.target.value);
        }}
      />
      <TextField
        label={t('composer.link.text')}
        dir="auto"
        autoComplete="off"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
        }}
      />
      <div className="flex items-center justify-end gap-3">
        {target.href !== '' && (
          <button type="button" onClick={props.onRemove} className="me-auto text-danger underline">
            {t('composer.link.remove')}
          </button>
        )}
        <button type="button" onClick={props.onCancel}>
          {t('common.cancel')}
        </button>
        <button type="submit" className="rounded-md bg-accent px-4 py-2 text-on-accent">
          {t('composer.link.save')}
        </button>
      </div>
    </form>
  );
}
