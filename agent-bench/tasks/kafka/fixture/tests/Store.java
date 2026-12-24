import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

public final class Store {
    public final Map<Integer, Long> next = new HashMap<>();
    public final Set<String> applied = new HashSet<>();
    public long balance;
}
