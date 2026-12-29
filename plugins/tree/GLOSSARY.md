# Tree

Everything that is linked, drawn as one tree. It does not know what the things are.

## Language

**Node**:
One thing in the tree. The plugin that owns it says how it looks.
_Avoid_: Item, entity

**Task**:
A root and everything under it, listed under Work.
_Avoid_: Work item

**Part**:
A row right under a task.
_Avoid_: Child, sub-item

**Root**:
A node that nothing contains.
_Avoid_: Top level

**Row**:
A line that a plugin adds under a node of another plugin.
_Avoid_: Detail

**Reference**:
A node drawn again somewhere else, without its children.
_Avoid_: Duplicate, alias

**Old**:
Said of a node drawn from memory, because its plugin did not answer.
_Avoid_: Stale, cached
