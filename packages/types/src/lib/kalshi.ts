export interface Serie {
    additional_prohibitions: null;
    category:                string;
    contract_terms_url:      string;
    contract_url:            string;
    fee_multiplier:          number;
    fee_type:                string;
    frequency:               string;
    settlement_sources:      SettlementSource[];
    tags:                    string[];
    ticker:                  string;
    title:                   string;
    product_metadata:        ProductMetadata;
}

export interface SettlementSource {
    name: string;
    url:  string;
}

export interface ProductMetadata {
    scope: string;
}

export interface Event {
    event_ticker:           string;
    series_ticker:          string;
    sub_title:              string;
    title:                  string;
    collateral_return_type: string;
    mutually_exclusive:     boolean;
    category:               string;
    available_on_brokers:   boolean;
    product_metadata:       ProductMetadata;
    strike_date:            Date;
    strike_period:          string;
    markets:                Market[];
}

export interface Market {
    ticker:                     string;
    event_ticker:               string;
    market_type:                string;
    title:                      string;
    subtitle:                   string;
    yes_sub_title:              string;
    no_sub_title:               string;
    created_time:               Date;
    updated_time:               Date;
    open_time:                  Date;
    close_time:                 Date;
    expiration_time:            Date;
    latest_expiration_time:     Date;
    settlement_timer_seconds:   number;
    status:                     string;
    response_price_units:       string;
    yes_bid:                    number;
    yes_bid_dollars:            string;
    yes_ask:                    number;
    yes_ask_dollars:            string;
    no_bid:                     number;
    no_bid_dollars:             string;
    no_ask:                     number;
    no_ask_dollars:             string;
    last_price:                 number;
    last_price_dollars:         string;
    volume:                     number;
    volume_fp:                  string;
    volume_24h:                 number;
    volume_24h_fp:              string;
    result:                     string;
    can_close_early:            boolean;
    open_interest:              number;
    open_interest_fp:           string;
    notional_value:             number;
    notional_value_dollars:     string;
    previous_yes_bid:           number;
    previous_yes_bid_dollars:   string;
    previous_yes_ask:           number;
    previous_yes_ask_dollars:   string;
    previous_price:             number;
    previous_price_dollars:     string;
    liquidity:                  number;
    liquidity_dollars:          string;
    expiration_value:           string;
    tick_size:                  number;
    rules_primary:              string;
    rules_secondary:            string;
    price_level_structure:      string;
    price_ranges:               PriceRange[];
    expected_expiration_time:   Date;
    settlement_value:           number;
    settlement_value_dollars:   string;
    settlement_ts:              Date;
    fee_waiver_expiration_time: Date;
    early_close_condition:      string;
    strike_type:                string;
    floor_strike:               number;
    cap_strike:                 number;
    functional_strike:          string;
    custom_strike:              ProductMetadata;
    mve_collection_ticker:      string;
    mve_selected_legs:          MveSelectedLeg[];
    primary_participant_key:    string;
    is_provisional:             boolean;
}

export interface MveSelectedLeg {
    event_ticker:                 string;
    market_ticker:                string;
    side:                         string;
    yes_settlement_value_dollars: string;
}

export interface PriceRange {
    start: string;
    end:   string;
    step:  string;
}

export interface Milestone {
    id:                    string;
    category:              string;
    type:                  string;
    start_date:            Date;
    related_event_tickers: string[];
    title:                 string;
    notification_message:  string;
    details:               ProductMetadata;
    primary_event_tickers: string[];
    last_updated_ts:       Date;
    end_date:              Date;
    source_id:             string;
}
