import { PropertyInfo } from './types';

const PROPERTY_RE = /public\s+([\w<>\[\]\.\?]+)\s+(\w+)\s*\{\s*get;\s*(?:set;\s*)?\}/g;

export function parseProperties(source: string): PropertyInfo[] {
  const props: PropertyInfo[] = [];
  for (const match of source.matchAll(PROPERTY_RE)) {
    props.push({ type: match[1], name: match[2] });
  }
  return props;
}

export function findClass(source: string, className: string): boolean {
  const classRe = new RegExp(`\\bclass\\s+${className}\\b`);
  return classRe.test(source);
}
