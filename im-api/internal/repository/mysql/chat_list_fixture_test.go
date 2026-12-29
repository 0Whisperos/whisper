package mysql

import (
	"context"
	"database/sql"
	"flag"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/go-sql-driver/mysql"
)

var testMySQL = flag.Bool("whisper-test-mysql", false, "also verify chat-list queries in a dedicated MySQL test schema using temporary tables")

// Opt in with WHISPER_TEST_MYSQL_DSN (schema whisper_test or whisper_test_*)
// and go test -count=1 ./internal/repository/mysql -args -whisper-test-mysql.
// No application config is loaded. All tables live only on this connection.
func checkMySQLFixture(t *testing.T, fixture, query, want string) {
	t.Helper()
	if !*testMySQL {
		return
	}
	cfg, err := mysql.ParseDSN(os.Getenv("WHISPER_TEST_MYSQL_DSN"))
	if err != nil || (cfg.DBName != "whisper_test" && !strings.HasPrefix(cfg.DBName, "whisper_test_")) {
		t.Fatal("set WHISPER_TEST_MYSQL_DSN to an isolated whisper_test or whisper_test_* schema")
	}
	cfg.MultiStatements = false
	connector, err := mysql.NewConnector(cfg)
	if err != nil {
		t.Fatal("invalid WHISPER_TEST_MYSQL_DSN")
	}
	ctx, cancel := context.WithTimeout(t.Context(), 15*time.Second)
	defer cancel()
	db := sql.OpenDB(connector)
	defer db.Close()
	conn, err := db.Conn(ctx)
	if err != nil {
		t.Fatal("could not connect to the dedicated MySQL test schema")
	}
	defer conn.Close()
	for _, stmt := range strings.Split(fixture, ";") {
		stmt = strings.TrimSpace(stmt)
		if stmt == "" {
			continue
		}
		if _, err := conn.ExecContext(ctx, stmt); err != nil {
			t.Fatalf("temporary fixture: %v", err)
		}
	}
	// MySQL error 1137 forbids reopening a temporary table in one statement.
	// Use an identical connection-local copy for the second reference only.
	query = strings.NewReplacer(
		"JOIN conversation_members peer", "JOIN peer_members peer",
		"FROM friend_requests r WHERE r.recipient_user_id", "FROM incoming_requests r WHERE r.recipient_user_id",
	).Replace(query)
	rows, err := conn.QueryContext(ctx, query)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	var result []string
	for rows.Next() {
		var id, value string
		if err := rows.Scan(&id, &value); err != nil {
			t.Fatal(err)
		}
		result = append(result, id+"|"+value)
	}
	if err := rows.Err(); err != nil {
		t.Fatal(err)
	}
	if got := strings.Join(result, "\n"); got != want {
		t.Fatalf("got:\n%s\nwant:\n%s", got, want)
	}
}
