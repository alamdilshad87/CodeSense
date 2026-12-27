import { strict as assert } from 'assert';
import { test } from 'node:test';
import { mdToHtml } from '../ui/markdown';

const html = (md: string) => mdToHtml(md).replace(/\n/g, '');

test('escapes HTML, including inside code blocks', () => {
  assert.equal(html('<img src=x>'), '<p>&lt;img src=x&gt;</p>');
  assert.equal(html('```\n<b>\n```'), '<pre><code>&lt;b&gt;</code></pre>');
});

test('renders rules and deep headings', () => {
  assert.equal(html('---'), '<hr>');
  assert.equal(html('## A'), '<h3>A</h3>');
  assert.equal(html('#### B'), '<h5>B</h5>');
});

test('keeps step numbers when bullets sit between them', () => {
  assert.equal(html('1. one\n- detail\n2. two'),
    '<ol><li value="1">one</li></ol><ul><li>detail</li></ul><ol><li value="2">two</li></ol>');
});
