import { supabase } from '../lib/supabase';

const cache = new Map<string, string>();

export async function translateBatch(texts: string[], target: string): Promise<string[]> {
  if (target === 'en') return texts;
  const result = [...texts];
  const missing: string[] = [];
  const indexes: number[] = [];
  texts.forEach((value, index) => {
    const cached = cache.get(target + '\\u0000' + value);
    if (cached !== undefined) result[index] = cached;
    else { missing.push(value); indexes.push(index); }
  });
  if (!missing.length) return result;
  if (!supabase) throw new Error('Sign in to BrightSteps to use cloud translation.');

  for (let offset = 0; offset < missing.length; offset += 80) {
    const batch = missing.slice(offset, offset + 80);
    const { data, error } = await supabase.functions.invoke('brightsteps-translate', { body: { texts: batch, target } });
    if (error) throw error;
    if (data?.error) throw new Error(String(data.error));
    if (!Array.isArray(data?.translations) || data.translations.length !== batch.length) {
      throw new Error('Translation service returned an unexpected response.');
    }
    data.translations.forEach((translated: string, index: number) => {
      const value = typeof translated === 'string' && translated ? translated : batch[index];
      cache.set(target + '\\u0000' + batch[index], value);
      result[indexes[offset + index]] = value;
    });
  }
  return result;
}

type TextState = { source: string; translated: string; target: string };
const textStates = new WeakMap<Text, TextState>();
const attributeStates = new WeakMap<Element, Map<string, TextState>>();
const ignoredSelector = 'script,style,noscript,textarea,input,select,option,code,pre,svg,[data-no-translate],[contenteditable="true"]';
const translatableAttributes = ['aria-label', 'title', 'placeholder', 'alt'];

function canTranslate(node: Text): boolean {
  const value = (node.nodeValue || '').trim();
  if (value.length < 2 || !/[A-Za-z]/.test(value)) return false;
  if (/^(https?:\\/\\/|[\\w.+-]+@[\\w.-]+\\.[A-Za-z]{2,})/.test(value)) return false;
  return !node.parentElement?.closest(ignoredSelector);
}

async function translateTextNodes(nodes: Text[], target: string) {
  const pending: Array<{ node: Text; source: string }> = [];
  for (const node of nodes) {
    const current = node.nodeValue || '';
    const state = textStates.get(node);
    if (target === 'en') {
      if (state && current === state.translated) node.nodeValue = state.source;
      if (state) textStates.set(node, { source: state.source, translated: state.source, target: 'en' });
      continue;
    }
    if (!canTranslate(node)) continue;
    if (state && current === state.translated && state.target === target) continue;
    pending.push({ node, source: state && current === state.translated ? state.source : current });
  }
  for (let offset = 0; offset < pending.length; offset += 80) {
    const batch = pending.slice(offset, offset + 80);
    try {
      const translations = await translateBatch(batch.map((item) => item.source), target);
      batch.forEach((item, index) => {
        const translated = translations[index] || item.source;
        textStates.set(item.node, { source: item.source, translated, target });
        if (item.node.isConnected) item.node.nodeValue = translated;
      });
    } catch (error) {
      console.warn('BrightSteps translation unavailable:', error);
    }
  }
}

async function translateAttributes(elements: Element[], target: string) {
  const pending: Array<{ element: Element; name: string; source: string }> = [];
  for (const element of elements) {
    if (element.closest(ignoredSelector)) continue;
    let states = attributeStates.get(element);
    if (!states) { states = new Map(); attributeStates.set(element, states); }
    for (const name of translatableAttributes) {
      const current = element.getAttribute(name);
      if (!current || !/[A-Za-z]/.test(current)) continue;
      const state = states.get(name);
      if (target === 'en') {
        if (state && current === state.translated) element.setAttribute(name, state.source);
        continue;
      }
      if (state && current === state.translated && state.target === target) continue;
      pending.push({ element, name, source: state && current === state.translated ? state.source : current });
    }
  }
  for (let offset = 0; offset < pending.length; offset += 80) {
    const batch = pending.slice(offset, offset + 80);
    try {
      const translations = await translateBatch(batch.map((item) => item.source), target);
      batch.forEach((item, index) => {
        const value = translations[index] || item.source;
        let states = attributeStates.get(item.element);
        if (!states) { states = new Map(); attributeStates.set(item.element, states); }
        states.set(item.name, { source: item.source, translated: value, target });
        if (item.element.isConnected) item.element.setAttribute(item.name, value);
      });
    } catch (error) {
      console.warn('BrightSteps attribute translation unavailable:', error);
    }
  }
}

export function installDocumentTranslation(target: string): () => void {
  const root = document.body;
  const scan = async (scope: ParentNode) => {
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);
    await translateTextNodes(nodes, target);
    const elements = scope instanceof Element
      ? [scope, ...Array.from(scope.querySelectorAll('*'))]
      : Array.from(scope.querySelectorAll('*'));
    await translateAttributes(elements, target);
  };

  void scan(root);
  if (target === 'en') return () => undefined;

  const observer = new MutationObserver((mutations) => {
    const added: Node[] = [];
    const changedText: Text[] = [];
    const changedElements = new Set<Element>();
    for (const mutation of mutations) {
      if (mutation.type === 'childList') added.push(...Array.from(mutation.addedNodes));
      if (mutation.type === 'characterData' && mutation.target instanceof Text) changedText.push(mutation.target);
      if (mutation.type === 'attributes' && mutation.target instanceof Element) changedElements.add(mutation.target);
    }
    if (changedText.length) void translateTextNodes(changedText, target);
    if (changedElements.size) void translateAttributes([...changedElements], target);
    for (const node of added) {
      if (node instanceof Text) void translateTextNodes([node], target);
      else if (node instanceof Element) void scan(node);
    }
  });
  observer.observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: translatableAttributes,
  });
  return () => observer.disconnect();
}
