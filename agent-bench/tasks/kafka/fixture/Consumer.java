import java.util.HashMap;
import java.util.Map;

public final class Consumer {
    private record Payment(String id, long cents) {}

    private final Store store;
    private final Map<Long, Payment> pending = new HashMap<>();

    public Consumer(Store store) {
        this.store = store;
    }

    public void assign(int partition, int epoch) {
        pending.clear();
    }

    public void revoke(int partition, int epoch) {
        pending.clear();
    }

    public void receive(int partition, int epoch, long offset, String id, long cents) {
        pending.put(offset, new Payment(id, cents));
    }

    public void complete(int partition, int epoch, long offset, boolean success) {
        Payment payment = pending.remove(offset);
        if (success && payment != null) {
            store.balance += payment.cents();
            store.applied.add(payment.id());
            store.next.put(partition, offset + 1);
        }
    }
}
