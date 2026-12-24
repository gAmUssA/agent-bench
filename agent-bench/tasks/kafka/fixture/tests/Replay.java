import java.util.TreeSet;

public final class Replay {
    public static void main(String[] args) {
        Store store = new Store();
        Consumer consumer = new Consumer(store);
        for (String command : args) {
            if (command.equals("restart")) {
                consumer = new Consumer(store);
                continue;
            }
            String[] fields = command.split(" ");
            int partition = Integer.parseInt(fields[1]);
            if (fields[0].equals("inspect")) {
                System.out.println(store.next.getOrDefault(partition, 0L) + " "
                        + store.balance + " " + new TreeSet<>(store.applied));
                continue;
            }
            int epoch = Integer.parseInt(fields[2]);
            switch (fields[0]) {
                case "assign" -> consumer.assign(partition, epoch);
                case "revoke" -> consumer.revoke(partition, epoch);
                case "receive" -> consumer.receive(partition, epoch, Long.parseLong(fields[3]),
                        fields[4], Long.parseLong(fields[5]));
                case "ok", "fail" -> consumer.complete(partition, epoch,
                        Long.parseLong(fields[3]), fields[0].equals("ok"));
                default -> throw new IllegalArgumentException(command);
            }
        }
    }
}
