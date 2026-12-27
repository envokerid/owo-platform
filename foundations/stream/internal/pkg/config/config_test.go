// SPDX-License-Identifier: EPL-2.0

package config

import (
	"os"
	"testing"
)

func TestSecureModeRequiresNonBlankSecret(t *testing.T) {
	const secretKey = "STREAM_SERVER_SECRET"

	for _, test := range []struct {
		name    string
		secret  string
		missing bool
	}{
		{name: "missing", missing: true},
		{name: "empty", secret: ""},
		{name: "whitespace", secret: "   "},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Setenv("STREAM_INSECURE", "false")
			t.Setenv(secretKey, test.secret) // Restore the original environment at cleanup.
			if test.missing {
				if err := os.Unsetenv(secretKey); err != nil {
					t.Fatal(err)
				}
			}
			_, err := FromEnv()
			if err == nil || err.Error() != "STREAM_SERVER_SECRET must be set to a non-empty value" {
				t.Fatal("expected secure configuration to report the missing or blank STREAM_SERVER_SECRET")
			}
		})
	}

	t.Run("configured", func(t *testing.T) {
		t.Setenv("STREAM_INSECURE", "false")
		t.Setenv(secretKey, " fixture ")
		config, err := FromEnv()
		if err != nil || config.ServerSecret != " fixture " {
			t.Fatal("expected secure configuration to keep the configured value")
		}
	})
}

func TestPublicSecretIsRefused(t *testing.T) {
	for _, secret := range []string{"secret", " secret ", "dev-only-token-secret-change-before-deployment"} {
		for _, insecure := range []string{"true", "false"} {
			t.Setenv("STREAM_INSECURE", insecure)
			t.Setenv("STREAM_SERVER_SECRET", secret)
			_, err := FromEnv()
			if err == nil || err.Error() != "STREAM_SERVER_SECRET must not be a publicly known default value" {
				t.Fatalf("expected the public value %q to be refused with STREAM_INSECURE=%s", secret, insecure)
			}
		}
	}
}
