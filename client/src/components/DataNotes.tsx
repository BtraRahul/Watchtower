import { ChevronDown } from "lucide-react";
import { Card, CardContent } from "./ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./ui/collapsible";
import { Button } from "./ui/button";
import type { DataIssue } from "../types";
import { issueText } from "../lib/format";

export function DataNotes({ issues }: { issues: DataIssue[] }) {
  return <Card className="wt-enter shadow-[var(--shadow)]" style={{ "--enter-delay": "340ms" } as React.CSSProperties}>
    <CardContent>
      <Collapsible>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" className="w-full justify-between px-0 text-left font-semibold">
            Data notes <span className="flex items-center gap-2 text-xs text-muted-foreground">{issues.length} in dataset <ChevronDown className="size-4" /></span>
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          {issues.length ? <ul className="mt-4 space-y-2 border-t pt-4 text-sm text-muted-foreground">
            {issues.map((issue, index) => <li key={`${issue.type}-${issue.date}-${issue.service}-${index}`}>• {issueText(issue)}</li>)}
          </ul> : <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">No data quality issues in this view.</p>}
        </CollapsibleContent>
      </Collapsible>
    </CardContent>
  </Card>;
}
