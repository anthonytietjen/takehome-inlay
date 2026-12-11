import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { healthUrl, server } from "../../test/server";
import { ApiCheck } from "../ApiCheck";

function renderApiCheck() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ApiCheck />
    </QueryClientProvider>,
  );
}

describe("ApiCheck", () => {
  it("shows the api's message after a successful check", async () => {
    renderApiCheck();
    await userEvent.click(screen.getByRole("button", { name: "Check api connection" }));

    expect(await screen.findByText("Connected")).toBeInTheDocument();
    expect(screen.getByText("Hello from the Inlay api")).toBeInTheDocument();
  });

  it("shows the error and request id when the api fails", async () => {
    server.use(
      http.get(healthUrl, () =>
        HttpResponse.json(
          {
            error: { code: "INTERNAL_ERROR", message: "Something went wrong", requestId: "req-9" },
          },
          { status: 500 },
        ),
      ),
    );
    renderApiCheck();
    await userEvent.click(screen.getByRole("button", { name: "Check api connection" }));

    expect(await screen.findByText("Needs you")).toBeInTheDocument();
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByText("Request req-9")).toBeInTheDocument();
  });
});
