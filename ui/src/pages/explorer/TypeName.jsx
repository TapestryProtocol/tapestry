import { Fragment } from 'react';
import { typeSegments } from '@tapestry/explorerRelationship';

/**
 * The name of a relationship type, which may go on to a next line after each underscore (ADR
 * tapestry-explorer-finish/0014 Amendment 1). A <wbr> holds no text, so what is copied is the name, and hidden
 * from assistive technology it puts no space in the name a browser gives them.
 */
export default function TypeName({ type }) {
  return typeSegments(type).map((part, i) => <Fragment key={i}>{i > 0 && <wbr aria-hidden="true" />}{part}</Fragment>);
}
