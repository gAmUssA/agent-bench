# Payment projection

One consumer handles a single topic. All methods execute serially on the poll thread.
The test driver calls the methods directly. It can restart the consumer with the same
Store. The Store represents durable state. Everything else is lost on restart.

* assign(partition, epoch) replaces that partition's pending work. Epochs increase
  strictly, including after restart. Ignore calls from revoked or superseded epochs.
  revoke drops only that assignment, preserving durable state and other partitions.
* receive(partition, epoch, offset, id, cents) registers a record for processing.
  First deliveries for a partition arrive in increasing offset order, possibly with
  gaps. A replay may repeat a pending or already committed offset. Ignore it.
  Offsets and signed payment amounts fit in long, including the next offset.
* complete(partition, epoch, offset, success) reports one processing attempt.
  Completions can arrive in any order. Ignore unknown or duplicate completions.
  A failure leaves that record pending for another attempt. Once successful, apply
  the payment immediately, even if an earlier record still blocks the commit.
* Store.next holds the next offset to consume per partition, default zero. Advance
  it to one past the last record in the successful prefix of delivered records.
  Never jump over pending records. Numeric holes are normal. Do not advance on
  delivery alone. A later failure cannot undo a success.
* Payment IDs are globally unique business keys. The same ID can be redelivered
  on another partition or at another offset. Apply its cents to Store.balance once
  across all assignments and restarts. A duplicate still needs a successful
  completion before its own offset can advance. Keep Store.applied accurate.

Do not change the public methods, Store or the driver. Release completed prefix state
as commits advance. No I/O or background threads are needed.
